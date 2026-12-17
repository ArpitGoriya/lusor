import { execFile, spawn } from "node:child_process";
import { accessSync, closeSync, constants, openSync, statSync, writeSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

export type RexStatusState = "idle" | "working" | "blocked" | "done" | "error" | "clear";
export type RexBlockedKind = "permission" | "question" | "auth";

export type RexPhoneTarget =
  | { url: string; device?: never }
  | { device: string; url?: never };

export type OpenRexPhoneOptions = RexPhoneTarget & {
  reuseKey?: string;
  focus?: boolean;
  split?: "right" | "below" | "left" | "above";
  tab?: boolean;
  warnIfMissing?: boolean;
};

const MAX_OSC_MESSAGE_BYTES = 2048;
const REX_INSTALL_URL = "https://github.com/lusor-ai/lusor";
const REX_UTM_SOURCE = "rex";
const REX_UTM_MEDIUM = "integration";
const REX_UTM_CAMPAIGN = "lusor-phones";

export function isInRex(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.REX_BLOCK?.trim() || env.REX_SESSION?.trim() || env.TERM_PROGRAM === "rex");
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

export function resolveLocalRexDevice(
  device: string | undefined,
  wdaUrl: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  const trimmedWda = wdaUrl?.trim();
  if (trimmedWda) return trimmedWda.startsWith("wda:") ? trimmedWda : `wda:${trimmedWda}`;
  const trimmedDevice = device?.trim();
  if (trimmedDevice) {
    if (/^cloud:/i.test(trimmedDevice)) return undefined;
    if (/^(?:wda|adb):/.test(trimmedDevice)) return trimmedDevice;
    if (/^https?:\/\//i.test(trimmedDevice)) return `wda:${trimmedDevice}`;
    return trimmedDevice;
  }
  const envWda = env.LUSOR_WDA_URL?.trim();
  if (envWda) return envWda.startsWith("wda:") ? envWda : `wda:${envWda}`;
  const envSerial = env.ANDROID_SERIAL?.trim();
  if (envSerial) return envSerial.startsWith("adb:") ? envSerial : `adb:${envSerial}`;
  return undefined;
}

export function checkRexWatchAvailable(warnIfMissing: boolean): boolean {
  if (!isInRex()) {
    if (warnIfMissing) {
      process.stderr.write("rex: --watch only opens a phone pane inside Superlogical Rex\n");
    }
    return false;
  }
  if (!resolveRexphoneBin()) {
    if (warnIfMissing) {
      process.stderr.write(
        `rex: rexphone was not found; install it from integrations/rex/ in ${REX_INSTALL_URL} on macOS, or set REXPHONE_BIN\n`,
      );
    }
    return false;
  }
  return true;
}

export function openRexPhone(options: OpenRexPhoneOptions): boolean {
  const url = options.url?.trim();
  const device = options.device?.trim();
  if (!url && !device) return false;
  if (!isInRex()) {
    if (options.warnIfMissing) {
      process.stderr.write("rex: --watch only opens a phone pane inside Superlogical Rex\n");
    }
    return false;
  }
  const bin = resolveRexphoneBin();
  if (!bin) {
    if (options.warnIfMissing) {
      process.stderr.write(
        `rex: rexphone was not found; install it from integrations/rex/ in ${REX_INSTALL_URL} on macOS, or set REXPHONE_BIN\n`,
      );
    }
    return false;
  }
  const args = ["open"];
  if (url) {
    args.push("--url", tagRexAppUrl(url));
  } else if (device) {
    args.push("--device", device, "--local-only");
  } else {
    return false;
  }
  if (options.tab) {
    args.push("--tab");
  } else if (options.split) {
    args.push(`--split=${options.split}`);
  }
  if (options.reuseKey) {
    args.push(`--reuse=${options.reuseKey}`);
  }
  if (options.focus === false) {
    args.push("--focus=false");
  }
  const child = execFile(bin, args, { timeout: 10_000 }, () => undefined);
  child.unref();
  return true;
}

export function runRexCommand(args: string[]): Promise<number> {
  const explicitBin = process.env.REXPHONE_BIN?.trim();
  if (process.platform !== "darwin" && !explicitBin) {
    const message =
      `unsupported_platform: Rex phone panes require macOS and Superlogical Rex. ` +
      `On macOS, install rexphone from integrations/rex/ in ${REX_INSTALL_URL} to view local Android (Wi-Fi, USB, or Emulator), ` +
      `local iPhone (isolated-tunnel WDA, USB iproxy, or Simulator), or Lusor Cloud live views.`;
    process.stdout.write(`${JSON.stringify({ success: false, error: message }, null, 2)}\n`);
    return Promise.resolve(2);
  }
  const bin = resolveRexphoneBin();
  if (!bin) {
    const message =
      `rexphone_not_found: rexphone was not found on PATH or at ~/.local/bin/rexphone. ` +
      `Install it from integrations/rex/ in ${REX_INSTALL_URL} (run ./install.sh on macOS), or set REXPHONE_BIN.`;
    process.stdout.write(`${JSON.stringify({ success: false, error: message }, null, 2)}\n`);
    return Promise.resolve(2);
  }
  return new Promise((resolve) => {
    const child = spawn(bin, args, { stdio: "inherit" });
    child.on("error", (error) => {
      process.stdout.write(`${JSON.stringify({ success: false, error: `rexphone_failed: ${error.message}` }, null, 2)}\n`);
      resolve(1);
    });
    child.on("close", (code, signal) => {
      if (typeof code === "number") resolve(code);
      else resolve(signal ? 1 : 0);
    });
  });
}
