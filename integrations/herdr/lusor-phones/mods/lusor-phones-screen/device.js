import { exec, appHome } from "herdr";

export const UTM = "utm_source=herdr&utm_medium=gallery&utm_campaign=lusor-phones";
export const PHONES_URL = `https://app.lusor.ai/phones?${UTM}`;
export const SELECTED = "lusor-phones.selected";

const LOGIN_SHELL_CASES = [
  'case "${SHELL##*/}" in',
  "  fish) exec \"$SHELL\" -lic 'exec node $argv' \"$@\" ;;",
  "  sh|bash|zsh|dash|ksh) exec \"$SHELL\" -lic 'exec node \"$@\"' node \"$@\" ;;",
  '  *) exec node "$@" ;;',
  "esac",
].join("\n");

const START_IN_BACKGROUND = [
  'LUSOR_FRAMES_KEY="$1"',
  "export LUSOR_FRAMES_KEY",
  "shift",
  'case "${SHELL##*/}" in',
  "  fish) nohup \"$SHELL\" -lic 'exec node $argv' \"$@\" </dev/null >/dev/null 2>&1 & ;;",
  "  sh|bash|zsh|dash|ksh) nohup \"$SHELL\" -lic 'exec node \"$@\"' node \"$@\" </dev/null >/dev/null 2>&1 & ;;",
  '  *) nohup node "$@" </dev/null >/dev/null 2>&1 & ;;',
  "esac",
].join("\n");

const ADB_KEYS = {
  Enter: 66, Backspace: 67, Tab: 61, Escape: 111,
  ArrowUp: 19, ArrowDown: 20, ArrowLeft: 21, ArrowRight: 22,
  back: 4, home: 3, recent: 187,
};
const WDA_KEYS = { Enter: "enter", Backspace: "backspace", back: "back", home: "home", recent: "app_switcher" };
const CLOUD_BUTTONS = new Set(["back", "home", "recent"]);
const SERIAL = /^[\w.:@%-]{1,200}$/;
const CLOUD_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const KEY_NAMES = { Enter: "Enter", Backspace: "Backspace", Tab: "Tab", Escape: "Escape", back: "Back", home: "Home", recent: "Recents" };

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function lastJson(stdout) {
  const line = stdout.trim().split("\n").findLast((l) => l.trim().startsWith("{"));
  try {
    return line ? JSON.parse(line) : null;
  } catch {
    return null;
  }
}

export async function lusor(args, timeout) {
  const script = `${appHome()}/mods/lusor-phones/lusor.mjs`;
  const done = await exec("sh", ["-c", LOGIN_SHELL_CASES, "sh", script, ...args], { timeout })
    .catch((error) => ({ stdout: "", stderr: String(error?.message ?? error) }));
  return lastJson(done.stdout)
    ?? { ok: false, error: done.stderr.trim().split("\n").pop() || "Node didn't answer. Lusor Phones needs Node 22 or later." };
}

export function startStream(phone, key, port) {
  const script = `${appHome()}/mods/lusor-phones-screen/stream.mjs`;
  const source = phone.route === "adb" ? ["adb", phone.adb, phone.serial] : ["wda", phone.url];
  return exec("sh", ["-c", START_IN_BACKGROUND, "sh", key, script, String(port), ...source], { timeout: 10_000 });
}

export function usable(phone) {
  if (!phone || typeof phone !== "object") return false;
  if (phone.route === "adb") return typeof phone.adb === "string" && /^\/.*\/adb$/.test(phone.adb) && SERIAL.test(phone.serial ?? "");
  if (phone.route === "wda") return typeof phone.url === "string" && /^https?:\/\/[^/@?#\s]+(\/[^?#\s]*)?$/.test(phone.url);
  if (phone.route === "cloud") return CLOUD_ID.test(phone.id ?? "");
  return false;
}

export function pngSize(bytes) {
  if (bytes.length < 24 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) return null;
  const u32 = (i) => ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
  const size = { width: u32(16), height: u32(20) };
  return size.width && size.height ? size : null;
}

export function oriented(size, frame) {
  if (!size || !frame) return size;
  return (size.width > size.height) === (frame.width > frame.height) ? size : { width: size.height, height: size.width };
}

function encodeAdbChunk(text) {
  let out = "";
  for (const ch of text) {
    if (ch === " ") out += "%s";
    else if (/[A-Za-z0-9]/.test(ch) || ch.codePointAt(0) > 0x7f) out += ch;
    else out += `\\${ch}`;
  }
  return out;
}

function adbTextArgs(text) {
  const parts = text.split("%s");
  return parts.map((part, i) => encodeAdbChunk(`${i > 0 ? "s" : ""}${part}${i < parts.length - 1 ? "%" : ""}`));
}

async function adbShell(phone, args, timeout = 15_000) {
  const done = await exec(phone.adb, ["-s", phone.serial, "shell", ...args.map(String)], { timeout });
  if (done.code !== 0) throw new Error(done.stderr.trim().split("\n").pop() || `adb answered ${done.code}`);
  return done.stdout;
}

async function wda(phone, path, body) {
  const done = await exec("curl", [
    "-sS", "-m", "20", "-o", "-", "-w", "\n%{http_code}", "-X", "POST",
    "-H", "Content-Type: application/json", "--data-binary", JSON.stringify(body), `${phone.url}${path}`,
  ], { timeout: 25_000 });
  if (done.code !== 0) throw new Error(done.stderr.trim().split("\n").pop() || "The iPhone runner didn't answer.");
  const lines = done.stdout.trimEnd().split("\n");
  const status = Number(lines.pop());
  const reply = lines.join("\n");
  if (status >= 200 && status < 300) return reply;
  let message = null;
  try {
    const parsed = JSON.parse(reply);
    message = parsed?.message ?? parsed?.error ?? parsed?.value?.message ?? null;
  } catch {}
  throw new Error(typeof message === "string" && message ? message.slice(0, 240) : `The iPhone runner answered ${status}.`);
}

export async function screenSize(phone) {
  if (phone.route === "adb") {
    const out = await adbShell(phone, ["wm", "size"], 10_000);
    const m = /Override size: (\d+)x(\d+)/.exec(out) ?? /Physical size: (\d+)x(\d+)/.exec(out);
    if (!m) throw new Error("The phone didn't report its screen size.");
    return { width: Number(m[1]), height: Number(m[2]) };
  }
  const bounds = JSON.parse(await wda(phone, "/state", {}))?.device_context?.screen_bounds;
  if (!(bounds?.width > 0 && bounds?.height > 0)) throw new Error("The iPhone didn't report its screen size.");
  return { width: bounds.width, height: bounds.height };
}

export function unsupported(phone, gesture) {
  if (gesture.kind !== "key") return null;
  const known = phone.route === "adb" ? gesture.key in ADB_KEYS
    : phone.route === "wda" ? gesture.key in WDA_KEYS
    : phone.platform === "ios" ? ["Enter", "back", "home"].includes(gesture.key)
    : gesture.key in ADB_KEYS;
  return known ? null : `${KEY_NAMES[gesture.key] ?? gesture.key} doesn't work on this ${phone.platform === "ios" ? "iPhone" : "phone"} from here.`;
}

const rect = (x, y) => `{{${x},${y}},{0,0}}`;

export async function sendLocal(phone, g) {
  if (phone.route === "adb") {
    if (g.kind === "tap") return adbShell(phone, g.long ? ["input", "swipe", g.x, g.y, g.x, g.y, 600] : ["input", "tap", g.x, g.y]);
    if (g.kind === "swipe") return adbShell(phone, ["input", "swipe", g.x1, g.y1, g.x2, g.y2, g.ms], 15_000 + g.ms);
    if (g.kind === "key") return adbShell(phone, ["input", "keyevent", ADB_KEYS[g.key]]);
    for (const arg of adbTextArgs(g.text)) await adbShell(phone, ["input", "text", arg], 15_000 + arg.length * 50);
    return;
  }
  if (g.kind === "tap") return wda(phone, "/gestures/tap", { rect: rect(g.x, g.y), count: 1, long_press: g.long });
  if (g.kind === "swipe") return wda(phone, "/gestures/swipe", { rect: rect(g.x1, g.y1), end_x: g.x2, end_y: g.y2, duration_ms: g.ms });
  if (g.kind === "key") return wda(phone, "/inputs/key", { key: WDA_KEYS[g.key] });
  return wda(phone, "/inputs/type", { rect: "", text: g.text, clear: false });
}

export function cloudActions(g) {
  if (g.kind === "tap") {
    return [g.long ? { type: "swipe", startX: g.x, startY: g.y, endX: g.x, endY: g.y, durationMs: 600 } : { type: "tap", x: g.x, y: g.y }];
  }
  if (g.kind === "swipe") return [{ type: "swipe", startX: g.x1, startY: g.y1, endX: g.x2, endY: g.y2, durationMs: g.ms }];
  if (g.kind === "key") return [CLOUD_BUTTONS.has(g.key) ? { type: g.key } : { type: "key", key: g.key }];
  return [{ type: "type", text: g.text }];
}
