import { execFile } from "node:child_process";
import { accessSync, closeSync, constants, openSync, statSync, writeSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

export type RexStatusState = "idle" | "working" | "blocked" | "done" | "error" | "clear";
export type RexBlockedKind = "permission" | "question" | "auth";

export type RexPaneTarget =
  | { url: string; device?: never }
  | { device: string; url?: never };

export type SyncRexPaneOptions = RexPaneTarget & {
  reuseKey?: string;
  force?: boolean;
};

const MAX_OSC_MESSAGE_BYTES = 2048;
const REX_UTM_SOURCE = "rex";
const REX_UTM_MEDIUM = "integration";
const REX_UTM_CAMPAIGN = "lusor-phones";

let rexAutoOverride: boolean | undefined;
const lastOpenedByReuseKey = new Map<string, string>();
const inFlightByReuseKey = new Map<string, { targetKey: string; token: symbol }>();
let syncEpoch = 0;

export function isInRex(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.REX_BLOCK?.trim() || env.REX_SESSION?.trim() || env.TERM_PROGRAM === "rex");
}

export function isRexAutoEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return rexAutoOverride ?? env.LUSOR_REX_AUTO === "1";
}

export function setRexAutoEnabled(enabled: boolean): void {
  rexAutoOverride = enabled;
  if (!enabled) resetRexSync();
}

export function toggleRexAuto(env: NodeJS.ProcessEnv = process.env): boolean {
  const next = !isRexAutoEnabled(env);
  setRexAutoEnabled(next);
  return next;
}

export function resetRexSync(): void {
  syncEpoch++;
  lastOpenedByReuseKey.clear();
  inFlightByReuseKey.clear();
}

function isExecutableFile(candidate: string): boolean {
  try {
    accessSync(candidate, constants.X_OK);
    return statSync(candidate).isFile();
  } catch {
    return false;
  }
}

export function resolveRexphoneBin(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const explicit = env.REXPHONE_BIN?.trim();
  if (explicit && isExecutableFile(explicit)) return explicit;
  for (const dir of (env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir, "rexphone");
    if (isExecutableFile(candidate)) return candidate;
  }
  const localBin = join(homedir(), ".local", "bin", "rexphone");
  if (isExecutableFile(localBin)) return localBin;
  return undefined;
}

export function tagRexAppUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return raw;
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "app.lusor.ai") return raw;
  parsed.searchParams.set("utm_source", REX_UTM_SOURCE);
  parsed.searchParams.set("utm_medium", REX_UTM_MEDIUM);
  parsed.searchParams.set("utm_campaign", REX_UTM_CAMPAIGN);
  return parsed.toString();
}

export function localRexDevice(
  target: { device?: string; wda_url?: string; id?: string },
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  const trimmedWda = target.wda_url?.trim();
  if (trimmedWda) return trimmedWda.startsWith("wda:") ? trimmedWda : `wda:${trimmedWda}`;
  const trimmedDevice = target.device?.trim();
  if (trimmedDevice) {
    if (/^cloud:/i.test(trimmedDevice)) return undefined;
    if (/^(?:wda|adb):/.test(trimmedDevice)) return trimmedDevice;
    if (/^https?:\/\//i.test(trimmedDevice)) return `wda:${trimmedDevice}`;
    return trimmedDevice;
  }
  if (target.id?.trim()) return undefined;
  const envWda = env.LUSOR_WDA_URL?.trim();
  if (envWda) return envWda.startsWith("wda:") ? envWda : `wda:${envWda}`;
  const envSerial = env.ANDROID_SERIAL?.trim();
  if (envSerial) return envSerial.startsWith("adb:") ? envSerial : `adb:${envSerial}`;
  return undefined;
}

export function syncRexPane(options: SyncRexPaneOptions): boolean {
  if (!isRexAutoEnabled() || !isInRex()) return false;
  const reuseKey = options.reuseKey ?? "pi";
  const rawUrl = options.url?.trim();
  const rawDevice = options.device?.trim();
  const taggedUrl = rawUrl ? tagRexAppUrl(rawUrl) : undefined;
  const targetKey = taggedUrl
    ? `url:${taggedUrl}`
    : rawDevice
      ? `device:${rawDevice}`
      : undefined;
  if (!targetKey) return false;
  if (
    !options.force &&
    (lastOpenedByReuseKey.get(reuseKey) === targetKey || inFlightByReuseKey.get(reuseKey)?.targetKey === targetKey)
  ) {
    return false;
  }
  const bin = resolveRexphoneBin();
  if (!bin) return false;
  const token = Symbol();
  const epoch = syncEpoch;
  inFlightByReuseKey.set(reuseKey, { targetKey, token });
  const args = ["open"];
  if (taggedUrl) {
    args.push("--url", taggedUrl);
  } else if (rawDevice) {
    args.push("--device", rawDevice, "--local-only");
  } else {
    inFlightByReuseKey.delete(reuseKey);
    return false;
  }
  args.push(`--reuse=${reuseKey}`, "--focus=false");
  const child = execFile(bin, args, { timeout: 10_000 }, (error) => {
    if (epoch !== syncEpoch) return;
    const current = inFlightByReuseKey.get(reuseKey);
    if (current?.token === token) {
      inFlightByReuseKey.delete(reuseKey);
    }
    if (!error) {
      if (!current || current.token === token) {
        lastOpenedByReuseKey.set(reuseKey, targetKey);
      }
    } else if (lastOpenedByReuseKey.get(reuseKey) === targetKey) {
      lastOpenedByReuseKey.delete(reuseKey);
    }
  });
  child.unref();
  return true;
}

function truncateUtf8(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  let bytes = 0;
  let end = 0;
  for (const char of text) {
    const size = Buffer.byteLength(char, "utf8");
    if (bytes + size > maxBytes) break;
    bytes += size;
    end += char.length;
  }
  return text.slice(0, end);
}

export function formatOsc7501(state: RexStatusState, message?: string, kind?: RexBlockedKind): string {
  const pairs = [`state=${state}`, "app=lusor"];
  if (state === "blocked" && kind) pairs.push(`kind=${kind}`);
  if (message) {
    const clean = truncateUtf8(message.replace(/[\x00-\x1f\x7f-\x9f]/g, " ").trim(), MAX_OSC_MESSAGE_BYTES);
    if (clean) pairs.push(`msg=${Buffer.from(clean, "utf8").toString("base64")}`);
  }
  return `\x1b]7501;${pairs.join(":")}\x1b\\`;
}

export function emitRexStatus(state: RexStatusState, message?: string, kind?: RexBlockedKind): boolean {
  if (!isInRex()) return false;
  const sequence = formatOsc7501(state, message, kind);
  if (process.stderr.isTTY) {
    process.stderr.write(sequence);
    return true;
  }
  if (!process.stdout.isTTY && !process.stdin.isTTY) return false;
  let fd: number | undefined;
  try {
    fd = openSync("/dev/tty", "w");
    writeSync(fd, sequence);
    return true;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {}
    }
  }
}
