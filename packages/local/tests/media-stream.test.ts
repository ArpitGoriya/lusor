import { describe, expect, test } from "bun:test";
import { createServer, type Server, type Socket } from "node:net";
import {
  connectMediaTcpStream,
  MediaPacketDecoder,
  parseAudioSpecificConfig,
  startWdaBroadcast,
  WdaStreamError,
  wrapAdtsFrame,
  type MediaPacket,
} from "../src/media-stream.js";

function framed(payload: Uint8Array, ptsUs: bigint, config = false, keyFrame = false): Buffer {
  const head = Buffer.alloc(12);
  head.writeBigUInt64BE((ptsUs & ((1n << 62n) - 1n)) | (config ? 1n << 63n : 0n) | (keyFrame ? 1n << 62n : 0n));
  head.writeUInt32BE(payload.length, 8);
  return Buffer.concat([head, payload]);
}

async function listen(server: Server, port = 0): Promise<number> {
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return (server.address() as { port: number }).port;
}

async function closedPort(): Promise<number> {
  const server = createServer();
  const port = await listen(server);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return port;
}

describe("MediaPacketDecoder", () => {
  test("decodes packets split at every byte boundary", () => {
    const stream = Buffer.concat([
      framed(Buffer.from([1, 2, 3]), 0n, true),
      framed(Buffer.from("key"), 1_234_567n, false, true),
      framed(Buffer.alloc(0), 7n),
      framed(Buffer.from("delta"), (1n << 62n) - 1n),
    ]);
    const decoder = new MediaPacketDecoder();
    const packets: MediaPacket[] = [];
    for (let i = 0; i < stream.length; i++) packets.push(...decoder.push(stream.subarray(i, i + 1)));

    expect(packets.map((p) => [p.ptsUs, p.config, p.keyFrame, Buffer.from(p.payload).toString("hex")])).toEqual([
      [0n, true, false, "010203"],
      [1_234_567n, false, true, Buffer.from("key").toString("hex")],
      [7n, false, false, ""],
      [(1n << 62n) - 1n, false, false, Buffer.from("delta").toString("hex")],
    ]);
  });

  test("decodes several packets from one chunk and keeps a partial tail", () => {
    const decoder = new MediaPacketDecoder();
    const whole = Buffer.concat([framed(Buffer.from("a"), 1n), framed(Buffer.from("bb"), 2n), framed(Buffer.from("ccc"), 3n)]);
    expect(decoder.push(whole.subarray(0, whole.length - 2)).map((p) => p.ptsUs)).toEqual([1n, 2n]);
    expect(decoder.push(whole.subarray(whole.length - 2)).map((p) => Buffer.from(p.payload).toString())).toEqual(["ccc"]);
  });

  test("refuses a packet over the size limit before buffering it", () => {
    const decoder = new MediaPacketDecoder(16);
    const head = Buffer.alloc(12);
    head.writeUInt32BE(17, 8);
    expect(() => decoder.push(head)).toThrow("media packet of 17 bytes exceeds the 16-byte limit");
    expect(new MediaPacketDecoder().push(framed(Buffer.alloc(16), 1n))).toHaveLength(1);
  });
});

describe("AAC framing", () => {
  test("parses AAC-LC 48 kHz stereo", () => {
    expect(parseAudioSpecificConfig(new Uint8Array([0x11, 0x90]))).toEqual({
      objectType: 2, samplingFrequencyIndex: 3, sampleRate: 48_000, channelConfiguration: 2,
    });
  });

  test("rejects configs it cannot express in ADTS", () => {
    expect(() => parseAudioSpecificConfig(new Uint8Array([0x11]))).toThrow("needs 2 bytes");
    expect(() => parseAudioSpecificConfig(new Uint8Array([0x29, 0x88]))).toThrow("object type 5");
    expect(() => parseAudioSpecificConfig(new Uint8Array([0x16, 0x88]))).toThrow("frequency index 13");
    expect(() => parseAudioSpecificConfig(new Uint8Array([0x11, 0x80]))).toThrow("channel configuration 0");
  });

  test("writes the exact 7-byte ADTS header", () => {
    const frame = wrapAdtsFrame(new Uint8Array(100).fill(0xaa), parseAudioSpecificConfig(new Uint8Array([0x11, 0x90])));
    expect(Buffer.from(frame.subarray(0, 7)).toString("hex")).toBe("fff14c800d7ffc");
    expect(frame.length).toBe(107);
    expect(frame[7]).toBe(0xaa);
    const length = ((frame[3]! & 0x03) << 11) | (frame[4]! << 3) | (frame[5]! >> 5);
    expect(length).toBe(107);
    expect(() => wrapAdtsFrame(new Uint8Array(8185), parseAudioSpecificConfig(new Uint8Array([0x11, 0x90])))).toThrow("does not fit");
  });
});

describe("connectMediaTcpStream", () => {
  test("retries until the listener binds, then delivers every packet", async () => {
    const port = await closedPort();
    const packets: MediaPacket[] = [];
    const connecting = connectMediaTcpStream({ host: "127.0.0.1", port, retryDelayMs: 50, onPacket: (p) => packets.push(p) });
    await Bun.sleep(200);
    const server = createServer((socket) => socket.write(Buffer.concat([framed(Buffer.from("cfg"), 0n, true), framed(Buffer.from("k"), 9n, false, true)])));
    await listen(server, port);
    try {
      const stream = await connecting;
      await Bun.sleep(50);
      expect(packets.map((p) => [p.config, p.keyFrame, p.ptsUs])).toEqual([[true, false, 0n], [false, true, 9n]]);
      stream.close();
      expect(await stream.ended).toEqual({ reason: "closed" });
    } finally {
      server.close();
    }
  });

  test("retries a connection that closes before any media", async () => {
    let accepted = 0;
    const server = createServer((socket) => {
      if (++accepted < 3) socket.destroy();
      else socket.write(framed(Buffer.from("k"), 1n, false, true));
    });
    const port = await listen(server);
    try {
      const stream = await connectMediaTcpStream({ host: "127.0.0.1", port, retryDelayMs: 20, onPacket: () => undefined });
      expect(accepted).toBe(3);
      stream.close();
    } finally {
      server.close();
    }
  });

  test("gives up after the first-packet window", async () => {
    const silent = createServer((socket) => socket.on("error", () => undefined));
    const port = await listen(silent);
    try {
      const began = Date.now();
      await expect(
        connectMediaTcpStream({ host: "127.0.0.1", port, firstPacketTimeoutMs: 300, retryDelayMs: 50, onPacket: () => undefined }),
      ).rejects.toThrow(`no media from 127.0.0.1:${port} within 300 ms`);
      expect(Date.now() - began).toBeLessThan(1500);
    } finally {
      silent.close();
    }
  });

  test("abort ends a live stream and a pending connect without leaking sockets", async () => {
    const sockets = new Set<Socket>();
    const server = createServer((socket) => {
      sockets.add(socket);
      socket.on("close", () => sockets.delete(socket));
      socket.write(framed(Buffer.from("k"), 1n, false, true));
    });
    const port = await listen(server);
    try {
      const controller = new AbortController();
      const stream = await connectMediaTcpStream({ host: "127.0.0.1", port, signal: controller.signal, onPacket: () => undefined });
      controller.abort();
      expect(await stream.ended).toEqual({ reason: "aborted" });
      await Bun.sleep(50);
      expect(sockets.size).toBe(0);

      const pending = new AbortController();
      const connecting = connectMediaTcpStream({ host: "127.0.0.1", port: await closedPort(), signal: pending.signal, retryDelayMs: 20, onPacket: () => undefined });
      setTimeout(() => pending.abort(), 100);
      await expect(connecting).rejects.toThrow("was cancelled");
    } finally {
      server.close();
    }
  });

  test("pause holds packets back until resume", async () => {
    let pts = 0n;
    const timers = new Set<ReturnType<typeof setInterval>>();
    const server = createServer((socket) => {
      socket.on("error", () => undefined);
      const timer = setInterval(() => socket.write(framed(Buffer.alloc(1024), ++pts, false, true)), 10);
      timers.add(timer);
      socket.on("close", () => clearInterval(timer));
    });
    const port = await listen(server);
    try {
      let received = 0;
      const stream = await connectMediaTcpStream({ host: "127.0.0.1", port, onPacket: () => void received++ });
      stream.pause();
      await Bun.sleep(50);
      const held = received;
      await Bun.sleep(200);
      expect(received).toBe(held);
      stream.resume();
      await Bun.sleep(100);
      expect(received).toBeGreaterThan(held);
      stream.close();
      expect(await stream.ended).toEqual({ reason: "closed" });
    } finally {
      for (const timer of timers) clearInterval(timer);
      server.close();
    }
  });

  test("ends with an error when the stream breaks the size limit", async () => {
    const head = Buffer.alloc(12);
    head.writeUInt32BE(64, 8);
    const server = createServer((socket) => {
      socket.on("error", () => undefined);
      socket.write(framed(Buffer.from("k"), 1n, false, true));
      setTimeout(() => socket.write(head), 50);
    });
    const port = await listen(server);
    try {
      const stream = await connectMediaTcpStream({ host: "127.0.0.1", port, maxPacketBytes: 32, onPacket: () => undefined });
      const end = await stream.ended;
      expect(end.reason).toBe("error");
      expect(end.error?.message).toContain("exceeds the 32-byte limit");
    } finally {
      server.close();
    }
  });
});

describe("WDA stream control", () => {
  const answer = (status: number, value: unknown) => (async () => Response.json({ value }, { status })) as unknown as typeof fetch;

  test("sends the Broadcast start body as JSON", async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const fetch = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return Response.json({ value: { state: "broadcasting" } });
    }) as unknown as typeof globalThis.fetch;
    expect(await startWdaBroadcast("http://127.0.0.1:8100/", { fetch })).toEqual({ state: "broadcasting" });
    expect(seen!.url).toBe("http://127.0.0.1:8100/stream/start");
    expect(seen!.init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(String(seen!.init.body))).toEqual({ timeout: 10, confirm_button_labels: ["Start Broadcast", "Start Sharing", "Start"] });
  });

  test("classifies failures", async () => {
    const kind = (promise: Promise<unknown>) => promise.then(() => "ok", (err: WdaStreamError) => err.kind);
    expect(await kind(startWdaBroadcast("http://wda", { fetch: answer(404, { error: "unknown command", message: "no route" }) }))).toBe("unsupported");
    expect(await kind(startWdaBroadcast("http://wda", { fetch: answer(500, { error: "unsupported operation", message: "no extension" }) }))).toBe("unsupported");
    expect(await kind(startWdaBroadcast("http://wda", { fetch: answer(408, { error: "timeout", message: "picker" }) }))).toBe("timeout");
    expect(await kind(startWdaBroadcast("http://wda", { fetch: answer(500, { error: "unknown error", message: "boom" }) }))).toBe("refused");
    expect(await kind(startWdaBroadcast(`http://127.0.0.1:${await closedPort()}`))).toBe("unreachable");
    const hang = (async (_: string, init: RequestInit) =>
      new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason)))) as unknown as typeof fetch;
    expect(await kind(startWdaBroadcast("http://wda", { fetch: hang, timeoutMs: 50 }))).toBe("timeout");
    const controller = new AbortController();
    const cancelled = kind(startWdaBroadcast("http://wda", { fetch: hang, signal: controller.signal }));
    controller.abort();
    expect(await cancelled).toBe("cancelled");
    expect(await kind(startWdaBroadcast("ftp://wda"))).toBe("unreachable");
  });
});
