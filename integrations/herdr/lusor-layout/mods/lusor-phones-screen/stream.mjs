import { execFile, spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import http from "node:http";
import http2 from "node:http2";
import https from "node:https";
import net from "node:net";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

const [portArg, kind, first, second] = process.argv.slice(2);
const key = process.env.LUSOR_FRAMES_KEY ?? "";
const port = Number(portArg);
const PNG_MAX_BYTES = 32 * 1024 * 1024;
const BACKLOG_BYTES = 8 * 1024 * 1024;
const FIRST_VIEWER_MS = 20_000;
const LAST_VIEWER_MS = 5_000;
const HELLO_MS = 5_000;
const SHOT_MS = 15_000;
const MISSES = 5;
const EMULATOR_WIDTH = 720;
const FRAME_MS = 33;
const WDA_STATUS_MS = 2_000;
const WDA_START_MS = 4_000;
const WDA_STOP_MS = 2_000;
const WDA_REPLY_BYTES = 1024 * 1024;
const CONNECT_MS = 2_000;
const CONNECT_RETRY_MS = 200;
const FIRST_FRAME_MS = 5_000;
const DECODER_STALL_MS = 5_000;
const SCREENSHOT_SILENT_MS = 8_000;
const START_SETTLE_MS = 2_500;
const DECODER_KILL_MS = 1_000;
const MAX_PACKET_BYTES = 8 * 1024 * 1024;
const PACKET_HEADER_BYTES = 12;
const CONFIG_FLAG = 1n << 63n;
const KEY_FRAME_FLAG = 1n << 62n;
const ACCESS_UNIT_DELIMITER = Buffer.from([0, 0, 0, 1, 0x09, 0xf0]);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SCREENSHOT_STREAM = { fps: 15, bitrate: 2_500_000 };
const DECODER_ARGS = [
  "-hide_banner", "-loglevel", "error", "-probesize", "32", "-analyzeduration", "0", "-flags", "low_delay",
  "-f", "h264", "-i", "pipe:0", "-vf", "scale='min(720,iw)':-2", "-threads", "1", "-f", "image2pipe", "-vcodec", "png", "pipe:1",
];

function envPort(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= 1 && value <= 65535 ? value : fallback;
}

const BROADCAST_VIDEO_PORT = envPort("LUSOR_WDA_VIDEO_PORT", 9300);
const SCREENSHOT_VIDEO_PORT = envPort("LUSOR_WDA_SCREENSHOT_VIDEO_PORT", 9302);

function source() {
  if (kind === "adb" && isAbsolute(first ?? "") && /^[\w.:@%-]{1,200}$/.test(second ?? "")) return { adb: first, serial: second };
  if (kind === "wda") {
    try {
      const url = new URL(first);
      if ((url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password && !url.search && !url.hash) {
        return { url: `${url.origin}${url.pathname.replace(/\/+$/, "")}` };
      }
    } catch {}
  }
  return null;
}

const from = source();
if (!Number.isInteger(port) || port < 1024 || port > 65535 || !/^[\x21-\x7e]{16,600}$/.test(key) || !from) {
  process.stderr.write("usage: LUSOR_FRAMES_KEY=<key> node stream.mjs <port> adb <adb path> <serial> | wda <runner url>\n");
  process.exit(2);
}

const viewers = new Set();
let latest = null;
let capturing = false;
let idle = null;
let teardown = null;
let decoder = null;
let noDecoder = false;
let ownedCapture = null;
let starting = null;
let releasing = Promise.resolve();
let stopping = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isPng = (b) => b?.length > 24 && b.length <= PNG_MAX_BYTES && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

function exitWhenAlone(ms) {
  clearTimeout(idle);
  idle = setTimeout(() => {
    if (!viewers.size) process.exit(0);
  }, ms);
}

function publish(png) {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(png.length);
  latest = Buffer.concat([head, png]);
  for (const viewer of viewers) if (viewer.writableLength < BACKLOG_BYTES) viewer.write(latest);
}

function screencap() {
  return new Promise((resolve) => {
    execFile(from.adb, ["-s", from.serial, "exec-out", "screencap", "-p"], { encoding: "buffer", maxBuffer: PNG_MAX_BYTES, timeout: SHOT_MS },
      (error, stdout) => resolve(!error && isPng(stdout) ? stdout : null));
  });
}

function wdaShot() {
  const url = new URL(`${from.url}/vision/screenshot`);
  return new Promise((resolve) => {
    const request = (url.protocol === "https:" ? https : http).get(url, { agent: false, timeout: SHOT_MS }, (response) => {
      const parts = [];
      let size = 0;
      response.on("data", (chunk) => {
        size += chunk.length;
        if (size > PNG_MAX_BYTES) request.destroy();
        else parts.push(chunk);
      });
      response.on("end", () => {
        const png = Buffer.concat(parts);
        resolve(response.statusCode === 200 && isPng(png) ? png : null);
      });
      response.on("error", () => resolve(null));
    });
    request.on("timeout", () => request.destroy());
    request.on("error", () => resolve(null));
  });
}

function emulatorGrpc() {
  const consolePort = /^emulator-(\d+)$/.exec(from.serial ?? "")?.[1];
  if (!consolePort) return null;
  const dirs = [
    join(homedir(), "Library/Caches/TemporaryItems/avd/running"),
    process.env.XDG_RUNTIME_DIR && join(process.env.XDG_RUNTIME_DIR, "avd/running"),
    process.env.ANDROID_EMULATOR_HOME && join(process.env.ANDROID_EMULATOR_HOME, "avd/running"),
    join(homedir(), ".android/avd/running"),
  ].filter(Boolean);
  for (const dir of dirs) {
    let names = [];
    try {
      names = readdirSync(dir).filter((name) => name.endsWith(".ini"));
    } catch {
      continue;
    }
    for (const name of names) {
      const ini = Object.fromEntries(readFileSync(join(dir, name), "utf8").split("\n").map((l) => l.trim().split("=")).filter((kv) => kv.length >= 2).map(([k, ...v]) => [k, v.join("=")]));
      if (ini["port.serial"] === consolePort && /^\d+$/.test(ini["grpc.port"] ?? "")) return { port: ini["grpc.port"], token: ini["grpc.token"] };
    }
  }
  return null;
}

function varint(n) {
  const out = [];
  for (; n > 127; n >>>= 7) out.push((n & 127) | 128);
  out.push(n);
  return out;
}

function imageField(message) {
  let i = 0;
  const read = () => {
    let value = 0;
    for (let shift = 0; i < message.length; shift += 7) {
      const byte = message[i++];
      value += (byte & 127) * 2 ** shift;
      if (!(byte & 128)) return value;
    }
    return -1;
  };
  while (i < message.length) {
    const tag = read();
    const wire = tag & 7;
    if (tag < 0) return null;
    if (wire === 2) {
      const length = read();
      if (length < 0 || i + length > message.length) return null;
      if (tag >> 3 === 4) return message.subarray(i, i + length);
      i += length;
    } else if (wire === 0) read();
    else if (wire === 1) i += 8;
    else if (wire === 5) i += 4;
    else return null;
  }
  return null;
}

function emulatorStream() {
  const grpc = emulatorGrpc();
  if (!grpc) return Promise.resolve(false);
  return new Promise((resolve) => {
    let streamed = false;
    let settled = false;
    const client = http2.connect(`http://127.0.0.1:${grpc.port}`);
    const finish = () => {
      if (settled) return;
      settled = true;
      clearInterval(watch);
      client.close();
      resolve(streamed);
    };
    const watch = setInterval(() => {
      if (!viewers.size) finish();
    }, 500);
    client.on("error", finish);
    const call = client.request({
      ":method": "POST",
      ":path": "/android.emulation.control.EmulatorController/streamScreenshot",
      "content-type": "application/grpc",
      te: "trailers",
      ...(grpc.token ? { authorization: `Bearer ${grpc.token}` } : {}),
    });
    const format = Buffer.from([0x08, 0x00, 0x18, ...varint(EMULATOR_WIDTH), 0x20, ...varint(EMULATOR_WIDTH * 4)]);
    const prefix = Buffer.alloc(5);
    prefix.writeUInt32BE(format.length, 1);
    call.end(Buffer.concat([prefix, format]));
    let pending = Buffer.alloc(0);
    call.on("data", (chunk) => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= 5) {
        const length = pending.readUInt32BE(1);
        if (pending.length < 5 + length) break;
        const png = imageField(pending.subarray(5, 5 + length));
        pending = pending.subarray(5 + length);
        if (isPng(png)) {
          streamed = true;
          publish(Buffer.from(png));
        }
      }
    });
    call.on("close", finish);
    call.on("error", finish);
  });
}

function wdaCall(method, path, body, ms) {
  const url = new URL(`${from.url}${path}`);
  const payload = body ? JSON.stringify(body) : null;
  const headers = payload ? { "content-type": "application/json", "content-length": Buffer.byteLength(payload) } : {};
  return new Promise((resolve) => {
    const request = (url.protocol === "https:" ? https : http).request(url, { method, agent: false, headers }, (response) => {
      const parts = [];
      let size = 0;
      response.on("data", (chunk) => {
        size += chunk.length;
        if (size > WDA_REPLY_BYTES) request.destroy();
        else parts.push(chunk);
      });
      response.on("end", () => {
        let value = null;
        try {
          value = JSON.parse(Buffer.concat(parts).toString("utf8"))?.value ?? null;
        } catch {}
        const ok = response.statusCode >= 200 && response.statusCode < 300 && value !== null && typeof value === "object" && !value.error;
        resolve({ status: response.statusCode, value: ok ? value : null });
      });
      response.on("close", () => resolve({ status: 0, value: null }));
    });
    const timer = setTimeout(() => request.destroy(), ms);
    request.on("close", () => clearTimeout(timer));
    request.on("error", () => resolve({ status: 0, value: null }));
    request.end(payload ?? undefined);
  });
}

function connectWithRetry(host, port, signal) {
  return new Promise((resolve) => {
    let socket = null;
    let retry = null;
    const giveUp = () => {
      clearTimeout(retry);
      clearTimeout(deadline);
      signal.removeEventListener("abort", giveUp);
      socket?.destroy();
      resolve(null);
    };
    const deadline = setTimeout(giveUp, CONNECT_MS);
    const attempt = () => {
      socket = net.connect({ host, port });
      socket.once("connect", () => {
        clearTimeout(deadline);
        signal.removeEventListener("abort", giveUp);
        socket.removeAllListeners("error");
        resolve(socket);
      });
      socket.once("error", () => {
        socket.destroy();
        retry = setTimeout(attempt, CONNECT_RETRY_MS);
      });
    };
    if (signal.aborted) return giveUp();
    signal.addEventListener("abort", giveUp);
    attempt();
  });
}

function releaseCapture() {
  const session = ownedCapture;
  if (!session) return releasing;
  ownedCapture = null;
  releasing = wdaCall("GET", "/stream/screenshot", null, WDA_STATUS_MS).then((status) =>
    status.value?.state === "capturing" && status.value.sessionId === session
      ? wdaCall("POST", "/stream/screenshot/stop", {}, WDA_STOP_MS)
      : null);
  return releasing;
}

function stopDecoder(child) {
  child.stdin.destroy();
  child.stdout.destroy();
  if (child.exitCode !== null || child.signalCode !== null) return;
  child.kill("SIGTERM");
  const force = setTimeout(() => child.kill("SIGKILL"), DECODER_KILL_MS);
  child.once("exit", () => clearTimeout(force));
}

function pngFrames(onPng, onError) {
  let buf = Buffer.alloc(1 << 20);
  let len = 0;
  let scan = PNG_SIGNATURE.length;
  return (chunk) => {
    if (len + chunk.length > buf.length) {
      const grown = Buffer.alloc(Math.max(buf.length * 2, len + chunk.length));
      buf.copy(grown, 0, 0, len);
      buf = grown;
    }
    chunk.copy(buf, len);
    len += chunk.length;
    for (;;) {
      if (len < PNG_SIGNATURE.length) return;
      if (!buf.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return onError();
      if (scan + 8 > len) return;
      const end = scan + 12 + buf.readUInt32BE(scan);
      if (end > PNG_MAX_BYTES) return onError();
      if (end > len) return;
      const type = buf.toString("latin1", scan + 4, scan + 8);
      scan = end;
      if (type !== "IEND") continue;
      onPng(Buffer.from(buf.subarray(0, end)));
      buf.copy(buf, 0, end, len);
      len -= end;
      scan = PNG_SIGNATURE.length;
    }
  };
}

function h264Packets(onPayload, onError) {
  let pending = Buffer.alloc(0);
  let config = null;
  let started = false;
  return (chunk) => {
    pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
    while (pending.length >= PACKET_HEADER_BYTES) {
      const flags = pending.readBigUInt64BE(0);
      const length = pending.readUInt32BE(8);
      if (length > MAX_PACKET_BYTES) return onError();
      if (pending.length < PACKET_HEADER_BYTES + length) return;
      const payload = pending.subarray(PACKET_HEADER_BYTES, PACKET_HEADER_BYTES + length);
      pending = pending.subarray(PACKET_HEADER_BYTES + length);
      if (!length) continue;
      if (length < 5 || payload[0] !== 0 || payload[1] !== 0 || !(payload[2] === 1 || (payload[2] === 0 && payload[3] === 1))) return onError();
      if (flags & CONFIG_FLAG) {
        config = Buffer.from(payload);
        if (started) onPayload(config, false);
        continue;
      }
      if (!started) {
        if (!config || !(flags & KEY_FRAME_FLAG)) continue;
        started = true;
        onPayload(config, false);
      }
      onPayload(Buffer.concat([payload, ACCESS_UNIT_DELIMITER]), true);
    }
  };
}

async function h264Preview(port, silentMs) {
  const host = new URL(from.url).hostname.replace(/^\[|\]$/g, "");
  const child = spawn("ffmpeg", DECODER_ARGS, { stdio: ["pipe", "pipe", "ignore"] });
  decoder = child;
  const abort = new AbortController();
  let streamed = false;
  let settled = false;
  let stopped = null;
  let tcp = null;
  let lastData = 0;
  let unanswered = 0;
  let unansweredSince = 0;
  let ended;
  const done = new Promise((resolve) => (ended = resolve));
  const finish = () => {
    if (!settled) {
      settled = true;
      abort.abort();
      clearTimeout(firstFrame);
      clearInterval(watch);
      tcp?.destroy();
      stopDecoder(child);
      ended();
    }
    stopped ??= releaseCapture();
    return stopped;
  };
  teardown = finish;
  const firstFrame = setTimeout(finish, FIRST_FRAME_MS);
  const watch = setInterval(() => {
    const now = Date.now();
    const stalled = unanswered >= 2 && now - unansweredSince > DECODER_STALL_MS;
    const silent = streamed && silentMs && now - lastData > silentMs;
    if (!viewers.size || stalled || silent) finish();
  }, 500);
  child.on("error", (error) => {
    if (error.code === "ENOENT") noDecoder = true;
    finish();
  });
  child.on("exit", finish);
  child.stdin.on("error", finish);
  child.stdout.on("data", pngFrames((png) => {
    if (settled || !isPng(png)) return;
    if (!streamed) {
      streamed = true;
      clearTimeout(firstFrame);
    }
    unanswered = 0;
    publish(png);
  }, finish));
  const feed = (payload, picture) => {
    if (settled) return;
    if (picture && !unanswered++) unansweredSince = Date.now();
    if (!child.stdin.write(payload) && !tcp.isPaused()) {
      tcp.pause();
      child.stdin.once("drain", () => tcp.resume());
    }
  };
  tcp = await connectWithRetry(host, port, abort.signal);
  if (!tcp || settled) {
    tcp?.destroy();
    finish();
  } else {
    const packets = h264Packets(feed, finish);
    lastData = Date.now();
    tcp.setNoDelay(true);
    tcp.on("data", (chunk) => {
      lastData = Date.now();
      packets(chunk);
    });
    tcp.on("error", finish);
    tcp.on("close", finish);
  }
  await done;
  await finish();
  if (teardown === finish) teardown = null;
  if (decoder === child) decoder = null;
  return streamed;
}

async function wdaH264Stream() {
  if (noDecoder) return false;
  const broadcast = await wdaCall("GET", "/stream", null, WDA_STATUS_MS);
  if (broadcast.value?.state === "broadcasting" && viewers.size && (await h264Preview(BROADCAST_VIDEO_PORT, 0))) return true;
  if (!viewers.size || stopping) return false;
  const shot = await wdaCall("GET", "/stream/screenshot", null, WDA_STATUS_MS);
  if (shot.value?.state === "capturing") return viewers.size > 0 && !stopping && h264Preview(SCREENSHOT_VIDEO_PORT, SCREENSHOT_SILENT_MS);
  if (shot.value?.state !== "idle" || !viewers.size || stopping) return false;
  starting = wdaCall("POST", "/stream/screenshot/start", SCREENSHOT_STREAM, WDA_START_MS).then((start) => {
    if (start.value?.state === "capturing" && typeof start.value.sessionId === "string") ownedCapture = start.value.sessionId;
  });
  await starting;
  starting = null;
  if (!ownedCapture) return false;
  if (!viewers.size || stopping) {
    await releaseCapture();
    return false;
  }
  return h264Preview(SCREENSHOT_VIDEO_PORT, SCREENSHOT_SILENT_MS);
}

async function shutdown() {
  stopping = true;
  teardown?.();
  if (starting) await Promise.race([starting, sleep(START_SETTLE_MS)]);
  await releaseCapture();
}

async function capture() {
  if (capturing) return;
  capturing = true;
  if (from.adb && (await emulatorStream())) {
    capturing = false;
    if (viewers.size) process.exit(1);
    return;
  }
  if (from.url) await wdaH264Stream();
  let misses = 0;
  while (viewers.size) {
    const started = Date.now();
    const png = from.adb ? await screencap() : await wdaShot();
    await sleep(FRAME_MS - (Date.now() - started));
    if (png) {
      misses = 0;
      publish(png);
    } else if (++misses >= MISSES) {
      process.exit(1);
    } else {
      await sleep(1000);
    }
  }
  capturing = false;
}

const server = net.createServer((socket) => {
  let hello = "";
  const deadline = setTimeout(() => {
    if (!viewers.has(socket)) socket.destroy();
  }, HELLO_MS);
  const onHello = (chunk) => {
    hello += chunk.toString("latin1");
    const end = hello.indexOf("\n");
    if (end < 0) {
      if (hello.length > 512) socket.destroy();
      return;
    }
    socket.off("data", onHello);
    clearTimeout(deadline);
    if (hello.slice(0, end) !== `LUSOR-FRAMES ${key}`) {
      socket.end("NO\n");
      return;
    }
    socket.setNoDelay(true);
    socket.write("OK\n");
    viewers.add(socket);
    clearTimeout(idle);
    if (latest) socket.write(latest);
    capture();
  };
  socket.on("data", onHello);
  socket.on("error", () => socket.destroy());
  socket.on("close", () => {
    viewers.delete(socket);
    if (!viewers.size) exitWhenAlone(LAST_VIEWER_MS);
  });
});
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    Promise.race([shutdown(), sleep(START_SETTLE_MS + WDA_STATUS_MS + WDA_STOP_MS)]).finally(() => process.exit(0));
  });
}
process.on("exit", () => decoder?.kill("SIGKILL"));
server.on("error", () => process.exit(1));
server.listen(port, "127.0.0.1", () => exitWhenAlone(FIRST_VIEWER_MS));
