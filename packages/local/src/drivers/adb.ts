import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatElements } from "@lusor/format";
import type {
  BrowserCdpOutcome, CaptureOutcome, CaptureReply, CaptureRequest, ChannelShellOutcome, ClipboardOutcome, ClipboardRequest, DeviceDetails,
  DeviceDriver, FilePullOutcome, FilePullRequest, FilePushOutcome, FilePushRequest, ForegroundApp, ForegroundAppUnsupported, FrameOutcome,
  OpenIntentOutcome, OpenIntentRequest, RecorderOutcome, ScreenReadOutcome, ScreenshotOutcome, ScreenshotRequest, ShellOutcome,
  StreamFrameRequest, VaultCapability, VerbOutcome, VerbReply, VerbRequest,
} from "../device-driver.js";
import { ANDROID_FOREGROUND_COMMAND, foregroundActivity, foregroundPackage } from "../device-driver.js";
import { boundedStreamPull, pinnedFileConfinement } from "../file-confinement.js";
import { LAUNCHABLE_APPS_COMMAND } from "../launchable-apps.js";
import {
  buildAmStartArgs, CLIPBOARD_MAX_BYTES, decodeFileBase64, DEVICE_FILE_MAX_BYTES, parseAndroidNotifications, shQuote,
  validateOpenIntent,
} from "../shortcuts.js";
import { parseUiautomatorXml, uiautomatorPackage, uiautomatorRotation, type ScreenSize } from "./uiautomator.js";

interface AdbResult {
  code: number;
  stdout: Buffer;
  stderr: string;
  overflowed: boolean;
}

type Params = Record<string, unknown>;
type Step = { ok: true; detail?: Record<string, unknown> } | { ok: false; error: string; unsupported?: true };

const DEFAULT_TIMEOUT_MS = 15_000;
const CAPTURE_TIMEOUT_MS = 20_000;
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const FILE_TIMEOUT_MS = 120_000;
const CDP_VERSION_TIMEOUT_MS = 5_000;
const PULL_HEADER_MAX_BYTES = 64;
const CLIPBOARD_UNSUPPORTED = /No shell command implementation|Unknown command|Can't find service|not supported|unsupported/i;
const KEYCODE_ENTER = 66;
const KEYCODE_DEL = 67;
const KEYCODE_MOVE_END = 123;
const KEYS: Record<string, number> = {
  home: 3, back: 4, enter: 66, return: 66, delete: 67, backspace: 67, del: 67, tab: 61, space: 62, escape: 111,
  recent: 187, recents: 187, app_switch: 187, menu: 82, search: 84, power: 26, volume_up: 24, volume_down: 25,
  up: 19, down: 20, left: 21, right: 22, dpad_up: 19, dpad_down: 20, dpad_left: 21, dpad_right: 22,
};
const PACKAGE = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+$/;
const ACTIVITY = /^\.?[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*$/;
const LAUNCHABLE_APPS = new RegExp(
  `^${LAUNCHABLE_APPS_COMMAND.replace(/\./g, "\\.").replace("query-activities", "query-activities(?: --user (\\d+))?")}$`,
);
const UNSUPPORTED_SWIPE_PARAMS = ["catch_after_ms", "catch_hold_ms", "catch_back_px", "hold_end_ms"];
const SLOW_DRAG_MS = 800;
const DEVICE_DETAILS_TIMEOUT_MS = 2_500;
const DEVICE_DETAILS_MAX_BYTES = 1024 * 1024;

export type AndroidWindowLockState = "locked" | "unlocked" | "uncertain";

interface BoolFlagPresence {
  hasTrue: boolean;
  hasFalse: boolean;
}

function extractBoolFlag(text: string, name: string): BoolFlagPresence {
  let hasTrue = false;
  let hasFalse = false;
  const re = new RegExp(`\\b${name}=(true|false)\\b`, "g");
  for (const match of text.matchAll(re)) {
    if (match[1] === "true") hasTrue = true;
    else if (match[1] === "false") hasFalse = true;
  }
  return { hasTrue, hasFalse };
}

function extractKeyguardDelegateShowing(text: string): BoolFlagPresence {
  let hasTrue = false;
  let hasFalse = false;
  let delegateIndent: number | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "") continue;
    const indent = line.length - line.trimStart().length;
    if (/^\s*KeyguardServiceDelegate\b/.test(line)) {
      delegateIndent = indent;
      const inline = /\bshowing=(true|false)\b/.exec(line);
      if (inline?.[1] === "true") hasTrue = true;
      else if (inline?.[1] === "false") hasFalse = true;
      continue;
    }
    if (delegateIndent !== null) {
      if (indent <= delegateIndent) {
        delegateIndent = null;
        continue;
      }
      const match = /\bshowing=(true|false)\b/.exec(line);
      if (match?.[1] === "true") hasTrue = true;
      else if (match?.[1] === "false") hasFalse = true;
    }
  }
  return { hasTrue, hasFalse };
}

function hasNonKeyguardCurrentFocus(text: string): boolean {
  const match = /\bmCurrentFocus=([^\r\n]+)/.exec(text);
  if (!match) return false;
  const value = match[1].trim();
  if (value === "" || value === "null") return false;
  return !/\b(?:Keyguard|StatusBar|NotificationShade|Bouncer|Lockscreen)\b/i.test(value);
}

export function parseAndroidWindowLockState(dumpsysWindowOutput: string): AndroidWindowLockState {
  if (!dumpsysWindowOutput || dumpsysWindowOutput.trim() === "") return "uncertain";

  const isKeyguardShowing = extractBoolFlag(dumpsysWindowOutput, "isKeyguardShowing");
  const mShowingLockscreen = extractBoolFlag(dumpsysWindowOutput, "mShowingLockscreen");
  const mDreamingLockscreen = extractBoolFlag(dumpsysWindowOutput, "mDreamingLockscreen");
  const delegateShowing = extractKeyguardDelegateShowing(dumpsysWindowOutput);
  const mAwake = extractBoolFlag(dumpsysWindowOutput, "mAwake");
  const mScreenOnFully = extractBoolFlag(dumpsysWindowOutput, "mScreenOnFully");
  const mInteractive = extractBoolFlag(dumpsysWindowOutput, "mInteractive");
  const screenStateOff = /\bscreenState=SCREEN_STATE_OFF\b/.test(dumpsysWindowOutput);
  const interactiveStateSleep = /\binteractiveState=INTERACTIVE_STATE_SLEEP\b/.test(dumpsysWindowOutput);

  if (
    isKeyguardShowing.hasTrue
    || mShowingLockscreen.hasTrue
    || mDreamingLockscreen.hasTrue
    || delegateShowing.hasTrue
    || mAwake.hasFalse
    || mScreenOnFully.hasFalse
    || mInteractive.hasFalse
    || screenStateOff
    || interactiveStateSleep
  ) {
    return "locked";
  }

  const keyguardExplicitlyFalse =
    isKeyguardShowing.hasFalse || mShowingLockscreen.hasFalse || delegateShowing.hasFalse;
  const awakeExplicitlyTrue =
    mAwake.hasTrue
    || mScreenOnFully.hasTrue
    || mInteractive.hasTrue
    || /\bscreenState=SCREEN_STATE_ON\b/.test(dumpsysWindowOutput)
    || /\binteractiveState=INTERACTIVE_STATE_AWAKE\b/.test(dumpsysWindowOutput);

  if (keyguardExplicitlyFalse && (awakeExplicitlyTrue || hasNonKeyguardCurrentFocus(dumpsysWindowOutput))) {
    return "unlocked";
  }

  return "uncertain";
}

function encodeAdbChunk(text: string): string {
  let out = "";
  for (const ch of text) {
    if (ch === " ") out += "%s";
    else if (/[A-Za-z0-9]/.test(ch) || ch.charCodeAt(0) > 0x7f) out += ch;
    else out += `\\${ch}`;
  }
  return out;
}

function adbTextArgs(text: string): string[] {
  const parts = text.split("%s");
  return parts.map((part, i) => encodeAdbChunk(`${i > 0 ? "s" : ""}${part}${i < parts.length - 1 ? "%" : ""}`));
}

function textProblem(verb: string, text: string): string | undefined {
  if (text === "") return `${verb} params missing 'text'`;
  if (text.includes("\0")) return `${verb}: text may not contain NUL bytes`;
  if (/[^\x00-\x7f]/.test(text)) return `${verb}: adb input types ASCII text only`;
  return undefined;
}

function int(params: Params, ...names: string[]): number | undefined {
  for (const name of names) {
    const v = params[name];
    if (typeof v === "number" && Number.isFinite(v)) return Math.round(v);
  }
  return undefined;
}

function str(params: Params, ...names: string[]): string {
  for (const name of names) {
    const v = params[name];
    if (typeof v === "string" && v !== "") return v;
  }
  return "";
}

function pngSize(png: Uint8Array): ScreenSize | undefined {
  if (png.length < 24 || png[0] !== 0x89 || png[1] !== 0x50) return undefined;
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

function safeSegment(value: string | undefined, fallback: string): string {
  const s = (value ?? "").replace(/[^A-Za-z0-9._-]/g, "_");
  return s === "" || /^\.+$/.test(s) ? fallback : s;
}

function isoWithOffset(epochMs: number, offsetMinutes: number): string {
  const shifted = new Date(epochMs + offsetMinutes * 60_000).toISOString().slice(0, 19);
  const abs = Math.abs(offsetMinutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `${shifted}${offsetMinutes < 0 ? "-" : "+"}${hh}:${mm}`;
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function firstLine(r: AdbResult): string {
  return `${r.stdout.toString("utf8")}\n${r.stderr}`.split("\n").find((l) => l.trim() !== "")?.trim() || `exit ${r.code}`;
}

function clipboardUnsupported(r: AdbResult): string | undefined {
  const err = r.stderr.trim();
  const out = r.stdout.toString("utf8").trim();
  if (CLIPBOARD_UNSUPPORTED.test(err)) return err.split("\n")[0];
  if (/^(?:No shell command implementation\.?|Unknown command:?[^\n]*|cmd: Can't find service: clipboard)$/i.test(out)) return out;
  return undefined;
}

function centre(target: unknown): { x: number; y: number } | undefined {
  if (!target || typeof target !== "object" || !("bounds" in target)) return undefined;
  const b = target.bounds;
  if (!b || typeof b !== "object" || !("left" in b && "top" in b && "right" in b && "bottom" in b)) return undefined;
  const [l, t, r, bt] = [b.left, b.top, b.right, b.bottom].map(Number);
  if (![l, t, r, bt].every(Number.isFinite) || r <= l || bt <= t) return undefined;
  return { x: Math.round((l + r) / 2), y: Math.round((t + bt) / 2) };
}

function parseResolvedLauncherActivity(stdout: string, expectedPkg: string): string | undefined {
  const lines = stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const last = lines.at(-1);
  if (!last) return undefined;
  const slash = last.indexOf("/");
  if (slash <= 0 || slash !== last.lastIndexOf("/")) return undefined;
  const resolvedPkg = last.slice(0, slash);
  const resolvedActivity = last.slice(slash + 1);
  if (resolvedPkg !== expectedPkg || !ACTIVITY.test(resolvedActivity)) return undefined;
  return resolvedActivity;
}

export class AdbDriver implements DeviceDriver {
  private physicalSize: Promise<ScreenSize | undefined> | undefined;

  constructor(readonly serial: string, readonly artifactDir: string, private readonly adbPath = "adb") {}

  private async adb(args: string[], signal?: AbortSignal, timeoutMs = DEFAULT_TIMEOUT_MS, maxBytes = MAX_OUTPUT_BYTES): Promise<AdbResult> {
    const pulled = await boundedStreamPull({
      source: { kind: "command", command: this.adbPath, args: ["-s", this.serial, ...args] },
      maxBytes,
      signal,
      timeoutMs,
    });
    return { code: pulled.code ?? -1, stdout: pulled.data ?? Buffer.alloc(0), stderr: pulled.stderr ?? "", overflowed: pulled.overflowed };
  }

  private async shellStep(args: string[], signal?: AbortSignal, timeoutMs?: number): Promise<Step> {
    const r = await this.adb(["shell", ...args], signal, timeoutMs);
    const printed = `${r.stdout.toString("utf8")}\n${r.stderr}`.trim();
    if (r.code !== 0 || /\b(?:Exception|Error)\b|monkey aborted/.test(printed)) {
      return { ok: false, error: printed.split("\n").find((l) => l.trim() !== "")?.trim() || `exit ${r.code}` };
    }
    return { ok: true };
  }

  private input(args: (string | number)[], signal?: AbortSignal, timeoutMs?: number): Promise<Step> {
    return this.shellStep(["input", ...args.map(String)], signal, timeoutMs);
  }

  private async keys(codes: number[], signal?: AbortSignal): Promise<Step> {
    return this.input(["keyevent", ...codes], signal);
  }

  private async clearFocused(signal?: AbortSignal): Promise<Step> {
    const selectAll = await this.input(["keycombination", 113, 29], signal);
    if (selectAll.ok) return this.keys([KEYCODE_DEL], signal);
    const end = await this.keys([KEYCODE_MOVE_END], signal);
    if (!end.ok) return end;
    return this.keys(Array<number>(200).fill(KEYCODE_DEL), signal);
  }

  private async typeText(text: string, signal?: AbortSignal): Promise<Step> {
    const lines = text.split(/\r?\n/);
    for (const [i, line] of lines.entries()) {
      if (i > 0) {
        const enter = await this.keys([KEYCODE_ENTER], signal);
        if (!enter.ok) return enter;
      }
      if (line === "") continue;
      for (const arg of adbTextArgs(line)) {
        const typed = await this.input(["text", arg], signal, DEFAULT_TIMEOUT_MS + arg.length * 50);
        if (!typed.ok) return typed;
      }
    }
    return { ok: true };
  }

  private async swipe(verb: "swipe" | "drag", p: Params, defaultMs: number, signal?: AbortSignal): Promise<Step> {
    const unsupported = UNSUPPORTED_SWIPE_PARAMS.filter((k) => p[k] !== undefined);
    if (p.stealth === true) unsupported.push("stealth");
    if (unsupported.length) return { ok: false, error: `${verb}: ${unsupported.join(", ")} not supported over adb` };
    const x1 = int(p, "startX", "x1", "start_x"), y1 = int(p, "startY", "y1", "start_y");
    const x2 = int(p, "endX", "x2", "end_x"), y2 = int(p, "endY", "y2", "end_y");
    if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) return { ok: false, error: `${verb} params missing coordinates` };
    const ms = Math.min(Math.max(int(p, "durationMs", "duration_ms") ?? defaultMs, 0), 10_000);
    return this.input([verb === "drag" ? "draganddrop" : "swipe", x1, y1, x2, y2, ms], signal, DEFAULT_TIMEOUT_MS + ms);
  }

  private async press(x: number, y: number, holdMs: number, signal?: AbortSignal): Promise<Step> {
    return holdMs > 0 ? this.input(["swipe", x, y, x, y, holdMs], signal, DEFAULT_TIMEOUT_MS + holdMs) : this.input(["tap", x, y], signal);
  }

  private async focusTarget(p: Params, signal?: AbortSignal): Promise<Step> {
    const at = centre(p.target);
    return at ? this.input(["tap", at.x, at.y], signal) : { ok: true };
  }

  private async deviceClock(signal?: AbortSignal): Promise<Step> {
    const r = await this.adb(["shell", "date +'%s %N %z'; getprop persist.sys.timezone"], signal);
    const [line = "", zone = ""] = r.stdout.toString("utf8").split(/\r?\n/).map((l) => l.trim());
    const m = /^(\d+) (\S+) ([+-])(\d{2})(\d{2})$/.exec(line);
    if (r.code !== 0 || !m) return { ok: false, error: `device_clock: unreadable date (${line || r.stderr.trim()})` };
    const [, seconds, nanos, sign, hours, minutes] = m;
    const offset = (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
    const epochMs = Number(seconds) * 1000 + (/^\d{9}$/.test(nanos) ? Math.floor(Number(nanos) / 1e6) : 0);
    const tz = zone || (offset === 0 ? "UTC" : `UTC${isoWithOffset(0, offset).slice(19)}`);
    return { ok: true, detail: { device_clock: { epoch_ms: epochMs, local: isoWithOffset(epochMs, offset), tz, utc_offset_minutes: offset } } };
  }

  private async resolveLauncherActivity(pkg: string, signal?: AbortSignal): Promise<string | undefined> {
    try {
      const r = await this.adb(
        ["shell", "cmd", "package", "resolve-activity", "--brief", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", pkg],
        signal,
      );
      if (r.code !== 0 || r.overflowed) return undefined;
      return parseResolvedLauncherActivity(r.stdout.toString("utf8"), pkg);
    } catch (err) {
      if (signal?.aborted) throw err;
      return undefined;
    }
  }

  private async verb(verb: string, p: Params, request: VerbRequest, signal?: AbortSignal): Promise<Step | undefined> {
    switch (verb) {
      case "tap": {
        const x = int(p, "x"), y = int(p, "y");
        if (x === undefined || y === undefined) return { ok: false, error: "tap params missing x/y" };
        if ((int(p, "count") ?? 1) > 1) return { ok: false, error: "tap: count > 1 is not supported over adb" };
        return this.press(x, y, int(p, "hold_ms") ?? 0, signal);
      }
      case "long_press": {
        const x = int(p, "x"), y = int(p, "y");
        if (x === undefined || y === undefined) return { ok: false, error: "long_press params missing x/y" };
        return this.press(x, y, Math.min(Math.max(int(p, "hold_ms", "duration_ms", "durationMs") ?? 1000, 1), 10_000), signal);
      }
      case "swipe":
        return this.swipe("swipe", p, 300, signal);
      case "drag":
        return this.swipe("drag", p, 1000, signal);
      case "type":
      case "type_secret": {
        const text = typeof p.text === "string" ? p.text : "";
        const problem = textProblem(verb, text);
        if (problem) return { ok: false, error: problem };
        const focus = await this.focusTarget(p, signal);
        if (!focus.ok) return focus;
        if (p.clear === true) {
          const cleared = await this.clearFocused(signal);
          if (!cleared.ok) return cleared;
        }
        return this.typeText(text, signal);
      }
      case "clear": {
        const focus = await this.focusTarget(p, signal);
        return focus.ok ? this.clearFocused(signal) : focus;
      }
      case "key": {
        const name = str(p, "key").toLowerCase();
        const code = int(p, "keyCode", "key_code") ?? (Object.hasOwn(KEYS, name) ? KEYS[name] : undefined);
        if (code === undefined || code < 0 || code > 1000) return { ok: false, error: "key params missing a known 'keyCode' or 'key'" };
        return this.keys([code], signal);
      }
      case "back":
      case "home":
      case "recent":
      case "recents":
        return this.keys([KEYS[verb]], signal);
      case "start_app":
      case "startapp":
      case "open_app": {
        const pkg = str(p, "package", "bundle_identifier", "app");
        if (!PACKAGE.test(pkg)) return { ok: false, error: `${verb}: '${pkg}' is not a package id` };
        const activity = str(p, "activity");
        if (activity) {
          if (!ACTIVITY.test(activity)) return { ok: false, error: `${verb}: '${activity}' is not an activity name` };
          return this.shellStep(["am", "start", "-W", "-n", `'${pkg}/${activity}'`], signal);
        }
        const resolved = await this.resolveLauncherActivity(pkg, signal);
        if (resolved) {
          try {
            const launched = await this.shellStep(
              ["am", "start", "-W", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", "-n", `'${pkg}/${resolved}'`],
              signal,
            );
            if (launched.ok) return launched;
          } catch (err) {
            if (signal?.aborted) throw err;
          }
          if (signal?.aborted) throw signal.reason ?? new Error("aborted");
        }
        return this.shellStep(["monkey", "-p", pkg, "-c", "android.intent.category.LAUNCHER", "1"], signal);
      }
      case "stop_app":
      case "stopapp":
      case "kill": {
        const pkg = str(p, "package", "bundle_identifier", "app");
        if (!PACKAGE.test(pkg)) return { ok: false, error: `${verb}: '${pkg}' is not a package id` };
        return this.shellStep(["am", "force-stop", pkg], signal);
      }
      case "device_clock":
        return this.deviceClock(signal);
      case "notification":
        return this.notifications(p, signal);
      case "open_url":
      case "open_intent": {
        const checked = validateOpenIntent({ url: p.url, app: p.app ?? p.package, action: p.action, extras: p.extras });
        if (!checked.ok) return { ok: false, error: `open_intent: ${checked.error}` };
        const outcome = await this.openIntent(checked.value, signal);
        if (!outcome.answered) return { ok: false, error: outcome.error };
        return { ok: true, detail: outcome.reply.activity ? { activity: outcome.reply.activity } : undefined };
      }
      case "get_ui_state":
      case "state": {
        const outcome = await this.capture({ captureType: verb, sessionId: request.sessionId }, signal);
        if (!outcome.answered) return { ok: false, error: outcome.error };
        return outcome.reply.error ? { ok: false, error: outcome.reply.error } : { ok: true, detail: { capture: outcome.reply } };
      }
      case "screenshot": {
        const shot = await this.takeScreenshot({ sessionId: request.sessionId, commandId: str(p, "command_id") || undefined }, signal);
        if (!shot.answered) return { ok: false, error: shot.body };
        return { ok: true, detail: { ...shot.reply } };
      }
      default:
        return undefined;
    }
  }

  async dispatch(request: VerbRequest, signal?: AbortSignal): Promise<VerbOutcome> {
    const verb = request.verb.trim().toLowerCase();
    let step: Step | undefined;
    try {
      step = await this.verb(verb, request.params ?? {}, request, signal);
    } catch (err) {
      return { answered: false, status: 503, error: `adb: ${err instanceof Error ? err.message : String(err)}` };
    }
    if (!step) return { answered: false, status: 501, error: `unknown verb '${request.verb}': the adb driver does not support it` };
    if (!step.ok && step.unsupported) return { answered: false, status: 501, error: step.error, unsupported: true };
    const reply: VerbReply = step.ok
      ? { ok: true, verb, exit_code: 0, error: null, ...step.detail }
      : { ok: false, verb, exit_code: 1, error: step.error };
    return { answered: true, reply };
  }

  private screenSize(signal?: AbortSignal): Promise<ScreenSize | undefined> {
    this.physicalSize ??= this.adb(["shell", "wm", "size"], signal).then((r) => {
      const printed = r.stdout.toString("utf8");
      const m = /Override size: (\d+)x(\d+)/.exec(printed) ?? /Physical size: (\d+)x(\d+)/.exec(printed);
      return m ? { width: Number(m[1]), height: Number(m[2]) } : undefined;
    }).catch(() => undefined);
    return this.physicalSize.then((size) => {
      if (!size) this.physicalSize = undefined;
      return size;
    });
  }

  private async dumpXml(signal?: AbortSignal): Promise<string> {
    const direct = (await this.adb(["exec-out", "uiautomator", "dump", "/dev/tty"], signal, CAPTURE_TIMEOUT_MS)).stdout.toString("utf8");
    const end = direct.lastIndexOf("</hierarchy>");
    if (end >= 0) return direct.slice(direct.indexOf("<"), end + "</hierarchy>".length);
    const dumpPath = `${pinnedFileConfinement.runtimeRoot}lusor-ui-${randomUUID()}.xml`;
    try {
      const dumped = await this.shellStep(["uiautomator", "dump", dumpPath], signal, CAPTURE_TIMEOUT_MS);
      if (!dumped.ok) throw new Error(`uiautomator dump: ${dumped.error}`);
      return (await this.adb(["exec-out", "cat", dumpPath], signal)).stdout.toString("utf8");
    } finally {
      await this.shellStep(["rm", "-f", dumpPath]).catch(() => undefined);
    }
  }

  async capture(_request: CaptureRequest, signal?: AbortSignal): Promise<CaptureOutcome> {
    let xml: string;
    let physical: ScreenSize | undefined;
    try {
      [xml, physical] = await Promise.all([this.dumpXml(signal), this.screenSize(signal)]);
    } catch (err) {
      return { answered: false, status: 503, error: `adb: ${err instanceof Error ? err.message : String(err)}` };
    }
    if (!xml.includes("<hierarchy")) return { answered: true, reply: { error: `uiautomator dump returned no tree: ${xml.trim().slice(0, 200)}` } };
    const turned = uiautomatorRotation(xml) % 2 === 1;
    const screen = physical && (turned ? { width: physical.height, height: physical.width } : physical);
    const effectiveScreen = screen ?? { width: Number.MAX_SAFE_INTEGER, height: Number.MAX_SAFE_INTEGER };
    const nodes = parseUiautomatorXml(xml, effectiveScreen);
    const packageName = uiautomatorPackage(xml, effectiveScreen);
    const { elements, element_count } = formatElements(nodes);
    const reply: CaptureReply = {
      snapshot_id: `adb-${randomUUID()}`,
      nodes,
      elements,
      element_count,
      ...(packageName ? { package_name: packageName } : {}),
    };
    if (screen) Object.assign(reply, { screen_dimensions: `${screen.width}x${screen.height}`, screen_width: screen.width, screen_height: screen.height });
    return { answered: true, reply };
  }

  async shell(_command: string): Promise<ShellOutcome> {
    return { answered: false, status: 501, error: "the adb driver runs no free-form shell commands" };
  }

  private async screencap(signal?: AbortSignal): Promise<Buffer> {
    const r = await this.adb(["exec-out", "screencap", "-p"], signal, CAPTURE_TIMEOUT_MS);
    if (r.code !== 0 || !pngSize(r.stdout)) throw new Error(`screencap: ${r.stderr.trim() || "no PNG returned"}`);
    return r.stdout;
  }

  async takeScreenshot(request: ScreenshotRequest, signal?: AbortSignal): Promise<ScreenshotOutcome> {
    const commandId = request.commandId ?? randomUUID();
    try {
      const png = await this.screencap(signal);
      const dir = join(this.artifactDir, "sessions", safeSegment(request.sessionId, "local"), "screenshots");
      const path = join(dir, `${safeSegment(commandId, randomUUID())}.png`);
      await pinnedFileConfinement.ownerDir(dir, this.artifactDir);
      await pinnedFileConfinement.writeOwnerFile(path, png);
      return { answered: true, reply: { ok: true, command_id: commandId, capture: { path, mime_type: "image/png", bytes: png.length, ...pngSize(png) } } };
    } catch (err) {
      return { answered: false, status: 503, body: err instanceof Error ? err.message : String(err) };
    }
  }

  async latestScreenshot(): Promise<FrameOutcome> {
    return { answered: false, status: 501, body: "the adb driver keeps no latest screenshot" };
  }

  async streamFrame(_request: StreamFrameRequest, signal?: AbortSignal): Promise<FrameOutcome> {
    try {
      const png = await this.screencap(signal);
      const size = pngSize(png);
      return { answered: true, reply: { data: new Uint8Array(png), mimeType: "image/png", takenAtMs: Date.now(), ...(size ? { displaySize: size } : {}) } };
    } catch (err) {
      return { answered: false, status: 503, body: err instanceof Error ? err.message : String(err) };
    }
  }

  private async readWindowLockState(signal?: AbortSignal): Promise<AndroidWindowLockState> {
    try {
      const policy = await this.adb(
        ["shell", "dumpsys", "window", "policy"],
        signal,
        DEVICE_DETAILS_TIMEOUT_MS,
        DEVICE_DETAILS_MAX_BYTES,
      );
      if (policy.code !== 0) return "uncertain";
      if (!policy.overflowed) {
        const parsed = parseAndroidWindowLockState(policy.stdout.toString("utf8"));
        if (parsed !== "uncertain") return parsed;
      }
      const full = await this.adb(
        ["shell", "dumpsys", "window"],
        signal,
        DEVICE_DETAILS_TIMEOUT_MS,
        DEVICE_DETAILS_MAX_BYTES,
      );
      if (full.code !== 0 || full.overflowed) return "uncertain";
      return parseAndroidWindowLockState(full.stdout.toString("utf8"));
    } catch (error) {
      if (signal?.aborted) throw error;
      return "uncertain";
    }
  }

  async deviceDetails(signal?: AbortSignal): Promise<DeviceDetails | null> {
    const lockState = await this.readWindowLockState(signal);
    if (lockState === "unlocked") {
      return {
        status: "connected",
        locked: false,
        screen_lock_state: "unlocked",
        device_info: { platform: "android", slow_drag_ms: SLOW_DRAG_MS, screen_lock_events: true },
      };
    }
    if (lockState === "locked") {
      return {
        status: "connected",
        locked: true,
        screen_lock_state: "locked",
        device_info: { platform: "android", slow_drag_ms: SLOW_DRAG_MS, screen_lock_events: true },
      };
    }
    return { device_info: { platform: "android", slow_drag_ms: SLOW_DRAG_MS } };
  }

  async vaultCapability(): Promise<VaultCapability | null> {
    return null;
  }

  async foregroundApp(signal?: AbortSignal): Promise<ForegroundApp | ForegroundAppUnsupported | null> {
    const printed = (await this.adb(["shell", ANDROID_FOREGROUND_COMMAND], signal)).stdout.toString("utf8");
    const pkg = foregroundPackage(printed), activity = foregroundActivity(printed);
    return pkg ? { bundleId: pkg, name: "", ...(activity ? { activity } : {}) } : null;
  }

  async channelShell(command: string, signal?: AbortSignal): Promise<ChannelShellOutcome> {
    const m = LAUNCHABLE_APPS.exec(command);
    if (!m) return { answered: false, status: 501, error: "the adb driver runs only the launchable-apps query" };
    const user = m[1] === undefined ? [] : ["--user", m[1]];
    const r = await this.adb(["shell", "cmd", "package", "query-activities", ...user, "--brief", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER"], signal);
    return { answered: true, reply: { success: r.code === 0, output: r.stdout.toString("utf8") } };
  }

  private async notifications(p: Params, signal?: AbortSignal): Promise<Step> {
    const op = str(p, "op");
    if (op !== "list") return { ok: false, unsupported: true, error: `notification: '${op}' is not supported over adb; only list is` };
    const pkg = str(p, "package");
    if (pkg && !PACKAGE.test(pkg)) return { ok: false, error: `notification: '${pkg}' is not a package id` };
    const r = await this.adb(["shell", "dumpsys", "notification", "--noredact"], signal, CAPTURE_TIMEOUT_MS);
    if (r.code !== 0) return { ok: false, error: `notification: dumpsys failed (${firstLine(r)})` };
    const replyableOnly = p.replyableOnly === true || p.replyable_only === true;
    const notification = parseAndroidNotifications(r.stdout.toString("utf8"), { package: pkg || undefined, replyableOnly });
    return { ok: true, detail: { notification } };
  }

  async clipboard(request: ClipboardRequest, signal?: AbortSignal): Promise<ClipboardOutcome> {
    const refuse = (status: number, reason: string, unsupported?: "driver"): ClipboardOutcome =>
      ({ answered: false, status, body: JSON.stringify(unsupported ? { unsupported, reason } : { reason }) });
    let args: string[];
    if (request?.action === "get") {
      args = ["cmd", "clipboard", "get-text"];
    } else if (request?.action === "set" && typeof request.text === "string") {
      if (request.text.includes("\0")) return refuse(400, "the clipboard text may not contain NUL bytes");
      const bytes = Buffer.byteLength(request.text, "utf8");
      if (bytes > CLIPBOARD_MAX_BYTES) return refuse(413, `the text is ${bytes} bytes of UTF-8; at most ${CLIPBOARD_MAX_BYTES} fit`);
      args = ["cmd", "clipboard", "set-text", request.text];
    } else {
      return refuse(400, "the clipboard request must be get, or set with text");
    }
    let r: AdbResult;
    try {
      r = await this.adb(["shell", ...args.map(shQuote)], signal);
    } catch (err) {
      return refuse(503, `adb: ${errorText(err)}`);
    }
    const unsupported = clipboardUnsupported(r);
    if (unsupported) return refuse(501, `this Android build has no clipboard shell command (${unsupported})`, "driver");
    if (r.code !== 0) return refuse(503, `the clipboard command failed (${firstLine(r)})`);
    if (request.action === "set") return { answered: true, reply: { ok: true } };
    return { answered: true, reply: { text: r.stdout.toString("utf8").replace(/\r?\n$/, "") } };
  }

  async openIntent(request: OpenIntentRequest, signal?: AbortSignal): Promise<OpenIntentOutcome> {
    const checked = validateOpenIntent(request);
    if (!checked.ok) return { answered: false, status: 400, error: `open_intent: ${checked.error}` };
    let r: AdbResult;
    try {
      r = await this.adb(["shell", ...buildAmStartArgs(checked.value).map(shQuote)], signal);
    } catch (err) {
      return { answered: false, status: 503, error: `adb: ${errorText(err)}` };
    }
    const lines = `${r.stdout.toString("utf8")}\n${r.stderr}`.split("\n").map((l) => l.trim()).filter((l) => l !== "" && !l.startsWith("Starting:"));
    const failure = lines.find((l) => /\b(?:Error|Exception)\b/.test(l));
    if (r.code !== 0 || failure) return { answered: false, status: 422, error: `open_intent: ${failure ?? lines[0] ?? `exit ${r.code}`}` };
    const activity = lines.map((l) => /^Activity: (\S+)$/.exec(l)?.[1]).find((a) => a !== undefined);
    return { answered: true, reply: activity ? { ok: true, activity } : { ok: true } };
  }

  async pushFile(request: FilePushRequest, signal?: AbortSignal): Promise<FilePushOutcome> {
    const path = pinnedFileConfinement.validateDevicePath("push_file", request?.path);
    if (!path.ok) return { answered: false, status: path.status, error: path.error };
    const content = decodeFileBase64(request.contentBase64, DEVICE_FILE_MAX_BYTES);
    if (!content.ok) return { answered: false, status: "tooLarge" in content ? 413 : 400, error: `push_file: ${content.error}` };
    const upload = `${pinnedFileConfinement.runtimeRoot}.lusor-push-${randomUUID()}`;
    let dir: string | undefined;
    try {
      dir = await mkdtemp(join(tmpdir(), "lusor-push-"));
      const local = join(dir, "file");
      await writeFile(local, content.value);
      const pushed = await this.adb(["push", local, upload], signal, FILE_TIMEOUT_MS);
      if (pushed.code !== 0) return { answered: false, status: 422, error: `push_file: ${firstLine(pushed)}` };
      const r = await this.adb(["shell", pinnedFileConfinement.pushScript(path.value, { kind: "raw", path: upload })], signal, FILE_TIMEOUT_MS);
      const output = r.stdout.toString("utf8");
      const refused = pinnedFileConfinement.parseRefusal("push_file", path.value, output);
      if (refused) return refused;
      const saved = pinnedFileConfinement.parseSavedFile(path.value, output, content.value.length);
      if (r.code !== 0 || (!saved.ok && saved.missing)) return { answered: false, status: 422, error: `push_file: ${firstLine(r)}` };
      if (!saved.ok) return { answered: false, status: saved.status, error: saved.error };
      return { answered: true, reply: { path: path.value, bytes: saved.bytes } };
    } catch (err) {
      return { answered: false, status: 503, error: `adb: ${errorText(err)}` };
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true });
      await this.adb(["shell", "rm", "-f", shQuote(upload)]).catch(() => undefined);
    }
  }

  async pullFile(request: FilePullRequest, signal?: AbortSignal): Promise<FilePullOutcome> {
    const path = pinnedFileConfinement.validateDevicePath("pull_file", request?.path);
    if (!path.ok) return { answered: false, status: path.status, error: path.error };
    const limit = pinnedFileConfinement.resolvePullMaxBytes(request.maxBytes);
    if (!limit.ok) return { answered: false, status: 400, error: `pull_file: ${limit.error}` };
    const max = limit.value;
    let r: AdbResult;
    try {
      r = await this.adb(["exec-out", pinnedFileConfinement.pullStreamScript(path.value, max)], signal, FILE_TIMEOUT_MS, max + PULL_HEADER_MAX_BYTES);
    } catch (err) {
      return { answered: false, status: 503, error: `adb: ${errorText(err)}` };
    }
    const newline = r.stdout.indexOf(0x0a);
    const head = r.stdout.subarray(0, newline < 0 ? r.stdout.length : newline).toString("utf8").trim();
    const grew = { answered: false as const, status: 413, error: `pull_file: the file grew past ${max} bytes while it was read; at most ${max} are allowed` };
    if (r.overflowed) return pinnedFileConfinement.parseRefusal("pull_file", path.value, head, max) ?? grew;
    if (!head.startsWith(pinnedFileConfinement.marks.data)) {
      return pinnedFileConfinement.parseRefusal("pull_file", path.value, head, max)
        ?? { answered: false, status: r.code === 0 ? 502 : 503, error: `pull_file: ${firstLine(r)}` };
    }
    const data = r.stdout.subarray(newline + 1);
    if (data.length > max) return grew;
    if (r.code !== 0) return { answered: false, status: 503, error: `pull_file: adb stopped mid-read (${r.stderr.trim().split("\n")[0] || `exit ${r.code}`})` };
    if (data.length !== Number(head.slice(pinnedFileConfinement.marks.data.length))) {
      return { answered: false, status: 409, error: `pull_file: ${path.value} changed on the phone while it was read; try again` };
    }
    return { answered: true, reply: { path: path.value, contentBase64: data.toString("base64"), bytes: data.length } };
  }

  async openBrowserCdp(signal?: AbortSignal): Promise<BrowserCdpOutcome> {
    let forwarded: AdbResult;
    try {
      forwarded = await this.adb(["forward", "tcp:0", "localabstract:chrome_devtools_remote"], signal);
    } catch (err) {
      return { answered: false, status: 503, error: `adb: ${errorText(err)}` };
    }
    const port = Number(forwarded.stdout.toString("utf8").trim());
    if (forwarded.code !== 0 || !Number.isInteger(port) || port <= 0 || port > 65_535) {
      return { answered: false, status: 503, error: `browser: adb forward failed (${firstLine(forwarded)})` };
    }
    let closed = false;
    let closing: Promise<void> | undefined;
    const remove = async (): Promise<void> => {
      let r: AdbResult;
      try {
        r = await this.adb(["forward", "--remove", `tcp:${port}`]);
      } catch (err) {
        throw new Error(`browser: adb forward --remove tcp:${port} failed (${errorText(err)}); the forward is still open`);
      }
      if (r.code !== 0 && !/listener '[^']*' not found/i.test(`${r.stdout.toString("utf8")}\n${r.stderr}`)) {
        throw new Error(`browser: adb forward --remove tcp:${port} failed (${firstLine(r)}); the forward is still open`);
      }
      closed = true;
    };
    const close = (): Promise<void> => {
      if (closed) return Promise.resolve();
      closing ??= remove().finally(() => {
        closing = undefined;
      });
      return closing;
    };
    const refuse = async (status: number, error: string): Promise<BrowserCdpOutcome> => {
      const cleanupFailure = await close().then(() => undefined, (err: unknown) => errorText(err));
      if (cleanupFailure === undefined) return { answered: false, status, error };
      return { answered: false, status, error: `${error}; ${cleanupFailure.replace(/^browser: /, "")}`, cleanupError: cleanupFailure };
    };
    try {
      const timeout = AbortSignal.timeout(CDP_VERSION_TIMEOUT_MS);
      const res = await fetch(`http://127.0.0.1:${port}/json/version`, { redirect: "manual", signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
      if (res.status >= 300 && res.status < 400) {
        return await refuse(502, `browser: the DevTools endpoint on 127.0.0.1:${port} answered a redirect (HTTP ${res.status}), which is not followed`);
      }
      const body: unknown = res.ok ? await res.json() : undefined;
      const endpoint = body && typeof body === "object" && "webSocketDebuggerUrl" in body ? body.webSocketDebuggerUrl : undefined;
      const ws = typeof endpoint === "string" ? new URL(endpoint) : undefined;
      if (!ws || (ws.protocol !== "ws:" && ws.protocol !== "wss:")) {
        return await refuse(502, "browser: Chrome answered without a DevTools WebSocket URL");
      }
      ws.protocol = "ws:";
      ws.hostname = "127.0.0.1";
      ws.port = String(port);
      return { answered: true, handle: { endpointUrl: `http://127.0.0.1:${port}`, wsUrl: ws.toString(), port, close } };
    } catch (err) {
      return refuse(503, `browser: Chrome's DevTools socket did not answer; open Chrome on the phone and try again (${errorText(err)})`);
    }
  }

  private async unsupportedRecorder(): Promise<RecorderOutcome> {
    return { ok: false, status: 501, reply: { error: "recording is not supported by the adb driver" } };
  }

  stopRecording(): Promise<RecorderOutcome> {
    return this.unsupportedRecorder();
  }

  startRecording(): Promise<RecorderOutcome> {
    return this.unsupportedRecorder();
  }

  holdSavedFrames(): Promise<RecorderOutcome> {
    return this.unsupportedRecorder();
  }

  async readScreen(): Promise<ScreenReadOutcome> {
    return { answered: false, status: 501, body: "the adb driver has no screen reader" };
  }
}
