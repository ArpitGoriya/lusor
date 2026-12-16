import { randomUUID } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join } from "node:path";

const USER_AGENT = "lusor-herdr/0.1.0";
const PRODUCTION_API = "https://api.lusor.ai";
const CALL_MS = 20_000;
const TURN_MS = 55_000;
const POLL_MS = 800;
const PNG_MAX_BYTES = 25 * 1024 * 1024;
const ID = /^[A-Za-z0-9._:-]{1,128}$/;
const FRAME = /^[a-z0-9-]{1,40}-\d{1,2}\.png$/;
const FIELDS = {
  tap: { x: "coord", y: "coord" },
  swipe: { startX: "coord", startY: "coord", endX: "coord", endY: "coord", durationMs: "duration" },
  type: { text: "text" },
  key: { key: "key" },
  back: {},
  home: {},
  recent: {},
  wait: { ms: "wait" },
  state: {},
  screenshot: {},
};
const KEYS = new Set(["Enter", "Backspace", "Tab", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Search"]);

class Refusal extends Error {}

const say = (body) => process.stdout.write(`\n${JSON.stringify(body)}\n`);
const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);

function httpsLink(v) {
  try {
    return new URL(v).protocol === "https:" ? v : null;
  } catch {
    return null;
  }
}

function apiOrigin() {
  const raw = process.env.LUSOR_API_URL?.trim() || PRODUCTION_API;
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Refusal("LUSOR_API_URL is not a URL");
  }
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  const bare = !url.username && !url.password && !url.search && !url.hash && url.pathname === "/";
  if (!bare || !(url.protocol === "https:" || (url.protocol === "http:" && loopback))) {
    throw new Refusal("LUSOR_API_URL must be an https:// origin, or http:// on this computer, with no path, user, query or fragment");
  }
  return url.origin;
}

function apiKey() {
  const key = process.env.LUSOR_API_KEY?.trim();
  if (!key) throw new Refusal("Set LUSOR_API_KEY in your shell to reach Lusor Cloud");
  return key;
}

async function api(method, path, body) {
  const origin = apiOrigin();
  const headers = { "X-Api-Key": apiKey(), "User-Agent": USER_AGENT, Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    headers["Idempotency-Key"] = randomUUID();
  }
  const response = await fetch(`${origin}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(CALL_MS),
  });
  const raw = await response.text();
  let json;
  try {
    json = raw ? JSON.parse(raw) : {};
  } catch {
    json = undefined;
  }
  if (!response.ok) {
    const code = text(json?.error) ?? `http_${response.status}`;
    const detail = text(json?.message);
    throw Object.assign(new Error(detail ? `${code}: ${detail.slice(0, 300)}` : code), { status: response.status });
  }
  if (!json || typeof json !== "object") throw new Error(`unexpected_response: ${method} ${path} answered no JSON object`);
  return json;
}

function cloudPhone(d) {
  if (!d || typeof d !== "object" || !ID.test(String(d.id ?? ""))) return [];
  return [{
    id: d.id,
    name: text(d.name) ?? d.id,
    platform: text(d.platform)?.toLowerCase() === "ios" ? "ios" : "android",
    connected: d.connected === true,
    tier: d.tier === "cloud_managed" ? "cloud" : "paired",
  }];
}

async function devices() {
  const env = { wdaUrl: text(process.env.LUSOR_WDA_URL) };
  if (!text(process.env.LUSOR_API_KEY)) return { ok: true, env, cloud: "no_key", devices: [] };
  const listed = await api("GET", "/v1/devices");
  return { ok: true, env, cloud: "ok", devices: (Array.isArray(listed.data) ? listed.data : []).flatMap(cloudPhone) };
}

function actions(raw) {
  let list;
  try {
    list = JSON.parse(raw);
  } catch {
    throw new Refusal("the actions are not JSON");
  }
  if (!Array.isArray(list) || list.length < 1 || list.length > 20) throw new Refusal("send 1 to 20 actions");
  return list.map((action) => {
    const fields = FIELDS[action?.type];
    if (!fields) throw new Refusal(`unknown action ${JSON.stringify(action?.type)}`);
    const out = { type: action.type };
    for (const [name, kind] of Object.entries(fields)) {
      const v = action[name];
      if (v === undefined && kind === "duration") continue;
      const ok = kind === "text" ? typeof v === "string" && v.length >= 1 && v.length <= 8192
        : kind === "key" ? KEYS.has(v)
        : kind === "coord" ? Number.isFinite(v) && v >= 0
        : kind === "wait" ? Number.isInteger(v) && v >= 1 && v <= 30_000
        : Number.isInteger(v) && v >= 1 && v <= 60_000;
      if (!ok) throw new Refusal(`${action.type}.${name} is out of range`);
      out[name] = kind === "coord" ? Math.round(v) : v;
    }
    return out;
  });
}

function frameFile(path) {
  if (!isAbsolute(path) || basename(dirname(path)) !== "lusor-phones-frames" || !FRAME.test(basename(path))) {
    throw new Refusal("the frame file must be a ring file in mods/lusor-phones-frames");
  }
  return path;
}

function pngSize(bytes) {
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || magic.some((b, i) => bytes[i] !== b)) return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

async function savePng(link, path) {
  let bytes;
  const inline = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(link);
  if (inline) {
    bytes = Buffer.from(inline[1], "base64");
  } else {
    const url = new URL(link);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error("the screenshot link is not a plain https:// link");
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(CALL_MS) });
    if (!response.ok) throw new Error(`the screenshot download answered ${response.status}`);
    if (Number(response.headers.get("content-length") ?? 0) > PNG_MAX_BYTES) throw new Error("the screenshot is too large");
    bytes = Buffer.from(await response.arrayBuffer());
  }
  const size = bytes.length <= PNG_MAX_BYTES ? pngSize(bytes) : null;
  if (!size) throw new Error("the screenshot is not a PNG");
  const staged = join(dirname(path), `.${basename(path)}.part`);
  await writeFile(staged, bytes);
  await rename(staged, path);
  return size;
}

function results(output) {
  try {
    const parsed = JSON.parse(output ?? "null");
    return Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" ? [parsed] : [];
  } catch {
    return [];
  }
}

function dims(width, height) {
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0 ? { width, height } : null;
}

async function settle(id) {
  const until = Date.now() + TURN_MS;
  for (;;) {
    const status = await api("GET", `/v1/interact/${encodeURIComponent(id)}`);
    if (status.status !== "processing" || Date.now() > until) return status;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

async function turn(device, task, rawActions, path) {
  if (!ID.test(device ?? "")) throw new Refusal("name the phone by its Lusor id");
  if (task !== "-" && !ID.test(task ?? "")) throw new Refusal("the task id is malformed");
  const direct = actions(rawActions);
  const frame = frameFile(path ?? "");
  let id = task === "-" ? null : task;
  let liveViewUrl = null;
  if (id) {
    try {
      await api("POST", `/v1/interact/${encodeURIComponent(id)}`, { direct });
    } catch (error) {
      if (error.status !== 404 && error.status !== 410) throw error;
      id = null;
    }
  }
  if (!id) {
    const started = await api("POST", "/v1/interact", { device, direct });
    id = text(started.id);
    if (!id || !ID.test(id)) throw new Error("unexpected_response: the task started without an id");
    liveViewUrl = httpsLink(text(started.liveViewUrl));
  }
  const status = await settle(id);
  if (status.status === "processing") return { ok: false, task: id, liveViewUrl, error: "The phone is still working on it. Refresh in a moment." };
  if (status.status !== "completed") {
    return { ok: false, task: id, liveViewUrl, error: text(status.error) ?? `The turn ended as ${status.status}.` };
  }
  const done = results(status.output);
  const state = done.findLast((r) => r?.type === "state");
  const shot = done.findLast((r) => r?.type === "screenshot");
  const image = text(shot?.screenshot) ? await savePng(shot.screenshot, frame) : null;
  return { ok: true, task: id, liveViewUrl, screen: dims(state?.screenWidth, state?.screenHeight), image };
}

function failure(error) {
  if (error instanceof Refusal) return error.message;
  if (error?.name === "TimeoutError") return "The Lusor API didn't answer in time.";
  if (error?.status === 401) return "Lusor didn't accept LUSOR_API_KEY. Make a new key in the Lusor app and set it in your shell.";
  const cause = error?.cause?.code ?? error?.cause?.message;
  return `${error?.message ?? error}${cause ? ` (${cause})` : ""}`;
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "devices") say(await devices());
  else if (command === "turn") say(await turn(...args));
  else throw new Refusal(`unknown command ${JSON.stringify(command ?? "")}`);
} catch (error) {
  say({ ok: false, error: failure(error) });
}
