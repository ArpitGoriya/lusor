import { formatElements, type StructuredNode } from "@lusor/format";
import {
  foregroundId,
  type CaptureOutcome,
  type CaptureRequest,
  type ChannelShellOutcome,
  type ClipboardOutcome,
  type ClipboardRequest,
  type DeviceDetails,
  type FilePullOutcome,
  type FilePullRequest,
  type FilePushOutcome,
  type FilePushRequest,
  type ForegroundApp,
  type ForegroundAppUnsupported,
  type FrameOutcome,
  type OpenIntentOutcome,
  type OpenIntentRequest,
  type PageMotion,
  type PageMotionRequest,
  type RecorderOutcome,
  type RecordingStartRequest,
  type RecordingStopRequest,
  type SavedFrameHoldRequest,
  type ScreenReadOutcome,
  type ScreenReadRequest as DriverScreenReadRequest,
  type ScreenshotOutcome,
  type ScreenshotRequest,
  type ShellOutcome,
  type StreamFrameRequest,
  type VaultCapability,
  type VerbOutcome,
} from "@lusor/local/device-driver";
import type { InterruptionPress } from "@lusor/local/interact-core";
import { conclusiveRead } from "@lusor/local/ios-rows";
import { gatedDriver, type ReadEvent, type ReadMode } from "@lusor/local/read-gate";
import { isEnter } from "@lusor/local/send-guard";
import type { PresenceDriver } from "./device-driver-factory.js";

export const PHONE_LOCKED =
  "The phone is locked, so nothing was sent. Call request_human now to ask the user to unlock it, " +
  "then continue the task. No action reaches the phone while it is locked.";

export const SCREENSHOT_EXPOSURE_ERROR =
  "screenshot_secret_exposure: screenshots are briefly unavailable while a secure entry is being requested; use device_snapshot, then retry.";

export const SYSTEM_UI = "com.android.systemui";

export const LOCK_GATED_VERBS: ReadonlySet<string> = new Set([
  "tap", "swipe", "type", "key", "clear", "set_value", "start_app", "open_app",
  "list_open", "nav_back", "list_scroll_to", "shell",
]);

export const FOREIGN_APP_VERBS: ReadonlySet<string> = new Set([
  "tap", "swipe", "type", "key", "clear", "set_value",
]);

export const SEND_CHECKED_TOOLS: ReadonlySet<string> = new Set([
  "tap", "tap_element", "key", "type",
]);

const SYSTEM_SURFACES: ReadonlySet<string> = new Set([
  "android", "com.android.systemui", "com.android.permissioncontroller",
  "com.google.android.permissioncontroller", "com.android.intentresolver", "com.android.packageinstaller",
  "com.google.android.packageinstaller", "com.google.android.gms",
]);

const KEYGUARD_ID = /^com\.android\.systemui:id\/\w*(?:keyguard|bouncer|pin_?view|pinentry|passwordentry|lockpattern)/i;

const KEYGUARD_READ_MS = 3_000;
const SEND_TREE_READ_MS = 10_000;
const FOREIGN_REFUSALS_BEFORE_ASK = 3;

export function showsKeyguard(nodes: ReadonlyArray<Pick<StructuredNode, "resource_id" | "visibility_pct">>): boolean {
  return nodes.some((n) => (n.visibility_pct ?? 100) > 0 && KEYGUARD_ID.test(n.resource_id ?? ""));
}

export function isLauncher(id: string): boolean {
  return /launcher|\.home$/.test(id) && !id.startsWith("ai.lusor.");
}

export function isSystemSurface(id: string): boolean {
  return SYSTEM_SURFACES.has(id) || isLauncher(id);
}

export function leavesApp(verb: string, params: Record<string, unknown>): boolean {
  return verb === "key" && ([3, 4].includes(Number(params.keyCode)) || params.key === "back" || params.key === "home");
}

export function isHomeKey(verb: string, params: Record<string, unknown>): boolean {
  return verb === "home" || (verb === "key" && (Number(params.keyCode) === 3 || params.key === "home"));
}

function parseJsonString(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

const isStateObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function findIosStateRecord(value: unknown, depth = 0): Record<string, unknown> | undefined {
  if (depth > 5) return undefined;
  const record = parseJsonString(value);
  if (!isStateObject(record)) return undefined;
  if (typeof record.a11y_tree === "string") return record;
  for (const key of ["capture", "body", "data", "result", "payload", "response"]) {
    if (!(key in record)) continue;
    const found = findIosStateRecord(record[key], depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

function findIosStateTree(value: unknown): string | undefined {
  const record = findIosStateRecord(value);
  return typeof record?.a11y_tree === "string" ? record.a11y_tree : undefined;
}

export interface SendGateRefusal {
  content: Array<{ type: "text"; text: string }>;
  details: { error: true; reason: string };
  isError: true;
}

export type SendGateSkip = "secret" | "prompt_close" | "mechanical" | "navigation";

export interface ToolSendCheckRequest {
  kind: "tool_send_check";
  verb: string;
  params: Record<string, unknown>;
  callId: string;
  signal?: AbortSignal;
}

export interface DispatchActionRequest {
  kind: "dispatch";
  verb: string;
  params: Record<string, unknown>;
  dispatchParams?: Record<string, unknown>;
  settleMaxMs?: number;
  timeoutMs?: number;
  sessionId?: string;
  signal?: AbortSignal;
  sendGateSkip?: SendGateSkip;
  isMutation?: boolean;
  beforeSend?: () => Promise<void>;
}

export interface ShellActionRequest {
  kind: "shell";
  command: string;
  signal?: AbortSignal;
  beforeSend?: () => Promise<void>;
}

export interface ChannelShellActionRequest {
  kind: "channel_shell";
  command: string;
  signal?: AbortSignal;
  beforeSend?: () => Promise<void>;
}

export interface OpenIntentActionRequest {
  kind: "open_intent";
  request: OpenIntentRequest;
  signal?: AbortSignal;
  beforeSend?: () => Promise<void>;
}

export type ScreenActionRequest =
  | ToolSendCheckRequest
  | DispatchActionRequest
  | ShellActionRequest
  | ChannelShellActionRequest
  | OpenIntentActionRequest;

export type GuardedActionResult<T> =
  | { guarded: true; outcome: T }
  | { guarded: false; refused: string; status?: number; sendRefusal?: SendGateRefusal };

export interface CaptureReadRequest {
  kind: "capture";
  request: CaptureRequest;
  signal?: AbortSignal;
}

export interface StreamFrameReadRequest {
  kind: "stream_frame";
  request: StreamFrameRequest;
  signal?: AbortSignal;
}

export interface TakeScreenshotReadRequest {
  kind: "take_screenshot";
  request: ScreenshotRequest;
  signal?: AbortSignal;
}

export interface ReadScreenReadRequest {
  kind: "read_screen";
  request: DriverScreenReadRequest;
  signal?: AbortSignal;
}

export interface PageMotionReadRequest {
  kind: "page_motion";
  request: PageMotionRequest;
  signal?: AbortSignal;
}

export interface ForegroundMatchReadRequest {
  kind: "foreground_match";
  expectedAppId: string;
  signal?: AbortSignal;
}

export type ScreenReadRequest =
  | CaptureReadRequest
  | StreamFrameReadRequest
  | TakeScreenshotReadRequest
  | ReadScreenReadRequest
  | PageMotionReadRequest
  | ForegroundMatchReadRequest;

export type PhonePromptSeen =
  | { name: string; kind?: string; press: InterruptionPress | null }
  | { why: string }
  | null;

export interface ScreenGuardConfig {
  platform: "android" | "ios";
  sessionId: string;
  ownAndroid: boolean;
  deviceShell: boolean;
  mechanicalRun: boolean;
  byokVision: boolean;
  byokScreen: boolean;
  haltOnInterruption?: boolean;
  readModeFor: (read: { kind: "tree" | "picture"; op: string }, signal?: AbortSignal) => ReadMode | Promise<ReadMode>;
  baseReadMode: () => ReadMode;
  onRead: (read: ReadEvent) => void;
  screenshotsBlocked: () => boolean;
  isCurrentTreeWithNodes: () => boolean;
  currentTreeShowsKeyguard: () => boolean;
  currentConclusiveIosTree?: () => string | null;
  turnListingTrees?: () => string[];
  foregroundNow: (signal?: AbortSignal) => Promise<string>;
  askForeground: (signal?: AbortSignal) => Promise<ForegroundApp | ForegroundAppUnsupported | null>;
  knownApp: () => string;
  hasTaskApp: (app: string) => boolean;
  maybeAcceptTaskStartApp: (app: string) => void;
  reopenApp: () => string;
  phonePrompt?: (signal?: AbortSignal) => Promise<PhonePromptSeen>;
  dispatchCloseTap?: (x: number, y: number, signal?: AbortSignal) => Promise<{ ok: boolean; error_message?: string }>;
  sendGateActive: () => boolean;
  currentToolCallId: () => string | undefined;
  sendLike: (verb: string, params: Record<string, unknown>, tree: string) => string | null;
  refuseByokSend: () => Promise<string>;
  hostedSendGate: (verb: string, params: Record<string, unknown>, signal?: AbortSignal) => Promise<SendGateRefusal | null>;
  noteDeviceAnswer: () => void;
}

export interface GuardedPhoneDriver {
  guardedScreenAction(req: ToolSendCheckRequest): Promise<SendGateRefusal | null>;
  guardedScreenAction(req: DispatchActionRequest): Promise<GuardedActionResult<VerbOutcome>>;
  guardedScreenAction(req: ShellActionRequest): Promise<GuardedActionResult<ShellOutcome>>;
  guardedScreenAction(req: ChannelShellActionRequest): Promise<GuardedActionResult<ChannelShellOutcome>>;
  guardedScreenAction(req: OpenIntentActionRequest): Promise<GuardedActionResult<OpenIntentOutcome>>;

  guardedScreenRead(req: CaptureReadRequest): Promise<CaptureOutcome>;
  guardedScreenRead(req: StreamFrameReadRequest): Promise<FrameOutcome>;
  guardedScreenRead(req: TakeScreenshotReadRequest): Promise<ScreenshotOutcome>;
  guardedScreenRead(req: ReadScreenReadRequest): Promise<ScreenReadOutcome>;
  guardedScreenRead(req: PageMotionReadRequest): Promise<PageMotion | { error: string }>;
  guardedScreenRead(req: ForegroundMatchReadRequest): Promise<void>;

  keyguardInTree(signal?: AbortSignal): Promise<boolean | null>;
  clearToolSendApproval(callId: string): void;
  noteIosTreeRead(tree: string): void;
  resetForeignRefusals(): void;

  readonly hasOpenIntent: boolean;
  readonly hasPageMotion: boolean;
  readonly hasPushFile: boolean;
  readonly hasPullFile: boolean;
  readonly hasPresence: boolean;

  presence(signal?: AbortSignal): Promise<number | "connected" | null>;
  foregroundApp(signal?: AbortSignal): Promise<ForegroundApp | ForegroundAppUnsupported | null>;
  deviceDetails(signal?: AbortSignal): Promise<DeviceDetails | null>;
  vaultCapability(signal?: AbortSignal): Promise<VaultCapability | null>;
  clipboard(request: ClipboardRequest, signal?: AbortSignal): Promise<ClipboardOutcome>;
  stopRecording(request: RecordingStopRequest, signal?: AbortSignal): Promise<RecorderOutcome>;
  startRecording(request: RecordingStartRequest, signal?: AbortSignal): Promise<RecorderOutcome>;
  holdSavedFrames(request: SavedFrameHoldRequest, signal?: AbortSignal): Promise<RecorderOutcome>;
  pushFile(request: FilePushRequest, signal?: AbortSignal): Promise<FilePushOutcome>;
  pullFile(request: FilePullRequest, signal?: AbortSignal): Promise<FilePullOutcome>;
}

/**
 * Wraps a raw device driver behind module-internal boundaries so every screen action
 * and read enforces lock, foreign-app, send, and read-mode guards.
 */
export function createGuardedScreenDriver(raw: PresenceDriver, cfg: ScreenGuardConfig): GuardedPhoneDriver {
  const gated = gatedDriver(raw, cfg.readModeFor, cfg.onRead);
  let appUnderSurface = "";
  let foreignRefusals = 0;
  const approvedToolCalls = new Set<string>();

  async function keyguardInTree(signal?: AbortSignal): Promise<boolean | null> {
    const budget = AbortSignal.timeout(KEYGUARD_READ_MS);
    try {
      const read = await raw.capture(
        { captureType: "sidecar_get_ui_state", sessionId: cfg.sessionId },
        signal ? AbortSignal.any([signal, budget]) : budget,
      );
      return read.answered && !read.reply.error && read.reply.nodes?.length ? showsKeyguard(read.reply.nodes) : null;
    } catch (error) {
      if (signal?.aborted) throw error;
      return null;
    }
  }

  async function iosInternalTree(purpose: "send_check", signal?: AbortSignal): Promise<string | null> {
    const budget = AbortSignal.timeout(SEND_TREE_READ_MS);
    try {
      const outcome = await raw.dispatch(
        { verb: "get_ui_state", params: { purpose }, sessionId: cfg.sessionId || undefined },
        signal ? AbortSignal.any([signal, budget]) : budget,
      );
      if (!outcome.answered || outcome.reply.ok !== true) return null;
      cfg.noteDeviceAnswer();
      const tree = findIosStateTree(outcome.reply.capture);
      return tree && conclusiveRead(tree) ? tree : null;
    } catch (error) {
      if (signal?.aborted) throw error;
      return null;
    }
  }

  async function internalSendTree(signal: AbortSignal | undefined): Promise<string | null> {
    if (cfg.platform === "ios") return iosInternalTree("send_check", signal);
    const budget = AbortSignal.timeout(SEND_TREE_READ_MS);
    try {
      const read = await raw.capture(
        { captureType: "sidecar_get_ui_state", sessionId: cfg.sessionId },
        signal ? AbortSignal.any([signal, budget]) : budget,
      );
      return read.answered && !read.reply.error && read.reply.nodes?.length ? formatElements(read.reply.nodes).elements : null;
    } catch (error) {
      if (signal?.aborted) throw error;
      return null;
    }
  }

  async function byokScreenSendGate(verb: string, params: Record<string, unknown>, signal: AbortSignal | undefined): Promise<boolean> {
    if (cfg.sendLike(verb, params, "") !== null) return true;
    if (verb !== "tap" && verb !== "tap_element" && !isEnter(verb, params)) return false;
    const tree = await internalSendTree(signal);
    return !tree?.trim() || cfg.sendLike(verb, params, tree) !== null;
  }

  async function sendGate(verb: string, params: Record<string, unknown>, signal: AbortSignal | undefined): Promise<SendGateRefusal | null> {
    if (cfg.byokScreen) {
      if (!(await byokScreenSendGate(verb, params, signal))) return null;
      return {
        content: [{ type: "text", text: await cfg.refuseByokSend() }],
        details: { error: true, reason: "destination_unconfirmed" },
        isError: true,
      };
    }
    return cfg.hostedSendGate(verb, params, signal);
  }

  async function deviceLockState(signal?: AbortSignal): Promise<"unlocked" | "locked" | "uncertain"> {
    const budget = AbortSignal.timeout(KEYGUARD_READ_MS);
    try {
      const details = await raw.deviceDetails(signal ? AbortSignal.any([signal, budget]) : budget);
      if (!details || details.status !== "connected" || details.device_info?.screen_lock_events !== true) {
        return "uncertain";
      }
      if (details.screen_lock_state === "locked" || details.locked === true) return "locked";
      if (details.screen_lock_state === "unlocked" && details.locked === false) return "unlocked";
      return "uncertain";
    } catch (error) {
      if (signal?.aborted) throw error;
      return "uncertain";
    }
  }

  async function lockScreenRefusal(
    verb: string,
    params: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<{ refusal: string | null; front?: string }> {
    if (!cfg.ownAndroid || leavesApp(verb, params) || !(LOCK_GATED_VERBS.has(verb) || (verb === "list_rows" && params.scroll))) {
      return { refusal: null };
    }
    const treeCurrent = cfg.isCurrentTreeWithNodes();
    const treeShows = treeCurrent && cfg.currentTreeShowsKeyguard();
    const front = cfg.deviceShell ? await cfg.foregroundNow(signal) : undefined;
    const clear = front !== undefined && front !== "" && front !== SYSTEM_UI;
    if (!treeShows && clear) return { refusal: null, front };
    const at = performance.now();
    const keyguard = await keyguardInTree(signal);
    const deviceLock = !treeShows && keyguard === null ? await deviceLockState(signal) : undefined;
    console.error(
      `[lock-check] ${JSON.stringify({
        session_id: cfg.sessionId,
        verb,
        front: front ?? null,
        tree_shows: treeShows,
        ms: Math.round(performance.now() - at),
        keyguard,
        ...(deviceLock !== undefined ? { device_lock: deviceLock } : {}),
      })}`,
    );
    const allowed = keyguard === false || (!treeShows && keyguard === null && deviceLock === "unlocked");
    return { refusal: allowed ? null : PHONE_LOCKED, front };
  }

  async function foreignAppRefusal(
    verb: string,
    params: Record<string, unknown>,
    signal?: AbortSignal,
    frontAsked?: string,
  ): Promise<string | null> {
    if (!cfg.ownAndroid || cfg.mechanicalRun || !FOREIGN_APP_VERBS.has(verb) || leavesApp(verb, params)) return null;
    const asked = frontAsked ?? await cfg.foregroundNow(signal);
    if (!asked && cfg.deviceShell) {
      console.error(`[foreign-app] ${JSON.stringify({ session_id: cfg.sessionId, verb, front: "", asked: false })}`);
      return "couldn't confirm which app is showing; nothing was sent. A tap, swipe, typing or key goes only to an app this task opened.";
    }
    const front = asked || cfg.knownApp();
    if (front && !isSystemSurface(front)) appUnderSurface = front;
    const app = front && isSystemSurface(front) ? appUnderSurface : front;
    if (app && !cfg.hasTaskApp(app)) cfg.maybeAcceptTaskStartApp(app);
    if (!app || cfg.hasTaskApp(app)) {
      foreignRefusals = 0;
      return null;
    }
    const refusals = ++foreignRefusals;
    console.error(`[foreign-app] ${JSON.stringify({ session_id: cfg.sessionId, verb, front, app, asked: asked !== "", refusals })}`);
    const refused = `the phone is showing ${app}, which this task didn't open; nothing was sent. `;
    if (refusals >= FOREIGN_REFUSALS_BEFORE_ASK) {
      return (
        refused +
        `That is ${refusals} refused actions in a row: stop acting and call request_human now, e.g. question ` +
        `"Another app came to the front of your phone. Should I go back and continue?" with options ["Continue", "Stop"].`
      );
    }
    const reopen = cfg.reopenApp();
    return (
      refused +
      "Don't act in it or look for another way through it (the shade, recents, the app-switch key): press Home, then " +
      (reopen ? `open ${reopen} again.` : "open the app this task needs.")
    );
  }

  async function guardedScreenAction(req: ToolSendCheckRequest): Promise<SendGateRefusal | null>;
  async function guardedScreenAction(req: DispatchActionRequest): Promise<GuardedActionResult<VerbOutcome>>;
  async function guardedScreenAction(req: ShellActionRequest): Promise<GuardedActionResult<ShellOutcome>>;
  async function guardedScreenAction(req: ChannelShellActionRequest): Promise<GuardedActionResult<ChannelShellOutcome>>;
  async function guardedScreenAction(req: OpenIntentActionRequest): Promise<GuardedActionResult<OpenIntentOutcome>>;
  async function guardedScreenAction(req: ScreenActionRequest): Promise<unknown> {
    if (req.kind === "tool_send_check") {
      const refusal = await sendGate(req.verb, req.params, req.signal);
      if (refusal) return refusal;
      approvedToolCalls.add(req.callId);
      return null;
    }

    if (req.kind === "shell") {
      const lock = await lockScreenRefusal("shell", {}, req.signal);
      if (lock.refusal) return { guarded: false, refused: lock.refusal } satisfies GuardedActionResult<ShellOutcome>;
      if (req.beforeSend) await req.beforeSend();
      try {
        const outcome = await raw.shell(req.command, req.signal);
        return { guarded: true, outcome } satisfies GuardedActionResult<ShellOutcome>;
      } catch (err) {
        return {
          guarded: true,
          outcome: { answered: false, status: 0, error: err instanceof Error ? err.message : String(err) },
        } satisfies GuardedActionResult<ShellOutcome>;
      }
    }

    if (req.kind === "channel_shell") {
      const lock = await lockScreenRefusal("shell", {}, req.signal);
      if (lock.refusal) return { guarded: false, refused: lock.refusal } satisfies GuardedActionResult<ChannelShellOutcome>;
      if (req.beforeSend) await req.beforeSend();
      try {
        const outcome = await raw.channelShell(req.command, req.signal);
        return { guarded: true, outcome } satisfies GuardedActionResult<ChannelShellOutcome>;
      } catch (err) {
        if (req.signal?.aborted) throw err;
        return {
          guarded: true,
          outcome: { answered: false, status: 0, error: err instanceof Error ? err.message : String(err) },
        } satisfies GuardedActionResult<ChannelShellOutcome>;
      }
    }

    if (req.kind === "open_intent") {
      if (!raw.openIntent) {
        return {
          guarded: true,
          outcome: { answered: false, status: 501, error: "this phone's driver cannot open an intent", unsupported: true },
        } satisfies GuardedActionResult<OpenIntentOutcome>;
      }
      const lock = await lockScreenRefusal("shell", {}, req.signal);
      if (lock.refusal) return { guarded: false, refused: lock.refusal, status: 409 } satisfies GuardedActionResult<OpenIntentOutcome>;
      if (req.beforeSend) await req.beforeSend();
      try {
        const outcome = await raw.openIntent(req.request, req.signal);
        return { guarded: true, outcome } satisfies GuardedActionResult<OpenIntentOutcome>;
      } catch (err) {
        return {
          guarded: true,
          outcome: { answered: false, status: 503, error: err instanceof Error ? err.message : String(err) },
        } satisfies GuardedActionResult<OpenIntentOutcome>;
      }
    }

    if (req.verb === "screenshot" && cfg.screenshotsBlocked()) {
      return { guarded: false, refused: SCREENSHOT_EXPOSURE_ERROR } satisfies GuardedActionResult<VerbOutcome>;
    }
    const lock = await lockScreenRefusal(req.verb, req.params, req.signal);
    if (lock.refusal) return { guarded: false, refused: lock.refusal } satisfies GuardedActionResult<VerbOutcome>;
    const foreign = await foreignAppRefusal(req.verb, req.params, req.signal, lock.front);
    if (foreign) return { guarded: false, refused: foreign } satisfies GuardedActionResult<VerbOutcome>;

    const callId = cfg.currentToolCallId();
    if (
      !req.sendGateSkip &&
      req.params.secret !== true &&
      SEND_CHECKED_TOOLS.has(req.verb) &&
      cfg.sendGateActive() &&
      !(callId && approvedToolCalls.has(callId))
    ) {
      const sendRefusal = await sendGate(req.verb, req.params, req.signal);
      if (sendRefusal) {
        return {
          guarded: false,
          refused: sendRefusal.content[0]?.text ?? "destination unconfirmed",
          sendRefusal,
        } satisfies GuardedActionResult<VerbOutcome>;
      }
    }

    if (req.beforeSend) await req.beforeSend();

    const sentParams = req.dispatchParams ?? req.params;
    const payload = {
      verb: req.verb,
      params: req.settleMaxMs && req.settleMaxMs > 0 ? { ...sentParams, settle_max_ms: req.settleMaxMs } : sentParams,
      sessionId: req.sessionId,
    };

    if (req.timeoutMs === undefined) {
      const outcome = await gated.dispatch(payload, req.signal);
      if (outcome.answered && outcome.reply.ok === true && isHomeKey(req.verb, req.params)) {
        appUnderSurface = "";
      }
      return { guarded: true, outcome } satisfies GuardedActionResult<VerbOutcome>;
    }

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new Error(`dispatchTypedVerb(${req.verb}) timed out after ${req.timeoutMs}ms`)),
      req.timeoutMs,
    );
    const onParentAbort = () => controller.abort(req.signal?.reason);
    if (req.signal) {
      if (req.signal.aborted) controller.abort(req.signal.reason);
      else req.signal.addEventListener("abort", onParentAbort, { once: true });
    }
    try {
      const outcome = await gated.dispatch(payload, controller.signal);
      if (outcome.answered && outcome.reply.ok === true && isHomeKey(req.verb, req.params)) {
        appUnderSurface = "";
      }
      return { guarded: true, outcome } satisfies GuardedActionResult<VerbOutcome>;
    } finally {
      clearTimeout(timer);
      if (req.signal) req.signal.removeEventListener("abort", onParentAbort);
    }
  }

  async function guardedScreenRead(req: CaptureReadRequest): Promise<CaptureOutcome>;
  async function guardedScreenRead(req: StreamFrameReadRequest): Promise<FrameOutcome>;
  async function guardedScreenRead(req: TakeScreenshotReadRequest): Promise<ScreenshotOutcome>;
  async function guardedScreenRead(req: ReadScreenReadRequest): Promise<ScreenReadOutcome>;
  async function guardedScreenRead(req: PageMotionReadRequest): Promise<PageMotion | { error: string }>;
  async function guardedScreenRead(req: ForegroundMatchReadRequest): Promise<void>;
  async function guardedScreenRead(req: ScreenReadRequest): Promise<unknown> {
    switch (req.kind) {
      case "capture":
        return gated.capture(req.request, req.signal);
      case "stream_frame":
        if (cfg.screenshotsBlocked()) {
          return { answered: false, status: 409, body: SCREENSHOT_EXPOSURE_ERROR } satisfies FrameOutcome;
        }
        return gated.streamFrame(req.request, req.signal);
      case "take_screenshot":
        if (cfg.screenshotsBlocked()) {
          return { answered: false, status: 409, body: SCREENSHOT_EXPOSURE_ERROR } satisfies ScreenshotOutcome;
        }
        return gated.takeScreenshot(req.request, req.signal);
      case "read_screen":
        if (cfg.screenshotsBlocked()) {
          return { answered: false, status: 409, body: SCREENSHOT_EXPOSURE_ERROR } satisfies ScreenReadOutcome;
        }
        return gated.readScreen(req.request, req.signal);
      case "page_motion":
        if (!gated.pageMotion) return { error: "this phone's driver does not support page motion tracking" };
        return gated.pageMotion(req.request, req.signal);
      case "foreground_match": {
        const front = foregroundId(
          await cfg.askForeground(req.signal).catch((e: unknown) => {
            if (req.signal?.aborted) throw e;
            return null;
          }),
        );
        if (!front && cfg.platform === "android") {
          throw new Error(`no_app: the phone did not say which app is in front, so ${req.expectedAppId} was not read`);
        }
        if (front && front !== req.expectedAppId) {
          throw new Error(`wrong_app: ${front} is showing, not ${req.expectedAppId}, so nothing was read`);
        }
        return;
      }
    }
  }

  return {
    guardedScreenAction,
    guardedScreenRead,
    keyguardInTree,
    clearToolSendApproval: (callId) => { approvedToolCalls.delete(callId); },
    noteIosTreeRead: () => {},
    resetForeignRefusals: () => { foreignRefusals = 0; },

    get hasOpenIntent() { return typeof raw.openIntent === "function"; },
    get hasPageMotion() { return typeof raw.pageMotion === "function"; },
    get hasPushFile() { return typeof raw.pushFile === "function"; },
    get hasPullFile() { return typeof raw.pullFile === "function"; },
    get hasPresence() { return typeof raw.presence === "function"; },

    presence: (signal) => (raw.presence ? raw.presence(signal) : Promise.resolve(null)),
    foregroundApp: (signal) => raw.foregroundApp(signal),
    deviceDetails: (signal) => raw.deviceDetails(signal),
    vaultCapability: (signal) => raw.vaultCapability(signal),
    clipboard: (request, signal) => raw.clipboard(request, signal),
    stopRecording: (request, signal) => raw.stopRecording(request, signal),
    startRecording: (request, signal) => raw.startRecording(request, signal),
    holdSavedFrames: (request, signal) => raw.holdSavedFrames(request, signal),
    pushFile: (request, signal) =>
      raw.pushFile
        ? raw.pushFile(request, signal)
        : Promise.resolve({ answered: false, status: 501, error: "this phone's driver cannot write files", unsupported: true }),
    pullFile: (request, signal) =>
      raw.pullFile
        ? raw.pullFile(request, signal)
        : Promise.resolve({ answered: false, status: 501, error: "this phone's driver cannot read files", unsupported: true }),
  };
}
