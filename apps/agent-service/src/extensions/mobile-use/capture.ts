import { formatElements, type FormatOptions, type StructuredNode } from "@lusor/format";
import { splitWebRows, type WebRows } from "@lusor/local/offscreen-rows";
import { paintedUnder } from "@lusor/local/paint-order";
import type { IdAnnotation } from "@lusor/local/element-ids";
import { rowAfterTap } from "../../row-control.js";
import { keyboardHintAfterCapture } from "@lusor/local/keyboard-rect";
import { resolverOf } from "@lusor/local/scroll-signal";
import { parseUi } from "@lusor/local/typed-task";
import { elementLabel } from "@lusor/local/typed-provenance";
import { foregroundId, type CaptureOutcome } from "@lusor/local/device-driver";
import {
  type IndexedElement, parseInteractiveElementsLegacy, buildIndexedElements, scopeOf, hintFields,
} from "./elements.js";
import type { CaptureOptions } from "./arguments.js";
import type { PhoneOffline, MobileSession } from "./session.js";

export interface CaptureBundle {
  originalAt: string;
  snapshot_id: string;
  elements: string;
  element_count: number;
  screen_dimensions: string;
  screen_width?: number;
  screen_height?: number;
  package_name?: string;
  nodes: StructuredNode[];
  webRows?: WebRows;
  keyboard?: StructuredNode[];
  has_raw_tree: boolean;
  interactive: IndexedElement[];
  options: CaptureOptions;
  ids?: IdAnnotation;
}

export type CaptureBundleResult =
  | { ok: true; bundle: CaptureBundle }
  | { ok: false; error: string; status?: number; code?: PhoneOffline["code"]; retryable?: boolean };

export type AndroidNodesRead =
  | { ok: true; nodes: StructuredNode[] }
  | { ok: false; error: string };

// Android does not validate an accessibility node's resource ID as package identity. This signal is not proof against a malicious app.
const NON_FOREGROUND_PACKAGES = new Set([
  "android",
  "com.android.systemui",
  "ai.lusor.app",
  "com.samsung.android.honeyboard",
  "com.google.android.inputmethod.latin",
  "com.touchtype.swiftkey",
  "com.sec.android.inputmethod",
]);

export const APP_ID_RE = /^[A-Za-z][A-Za-z0-9_-]*(?:\.[A-Za-z][A-Za-z0-9_-]*)+$/;
const APP_ID_MAX_LEN = 255;

function isValidAppId(value: string): boolean {
  return value.length > 0 && value.length <= APP_ID_MAX_LEN && APP_ID_RE.test(value);
}

function packageFromResourceId(resourceId: string | null): string | null {
  if (!resourceId) return null;
  const sep = resourceId.indexOf(":id/");
  if (sep <= 0) return null;
  const pkg = resourceId.slice(0, sep);
  if (!isValidAppId(pkg)) return null;
  if (NON_FOREGROUND_PACKAGES.has(pkg)) return null;
  return pkg;
}

type FocusAttribution =
  | { state: "resolved"; package: string }
  | { state: "conflict" }
  | { state: "unattributed" }
  | { state: "none" };

/** Android capture flattens multiple windows and omits filtered ancestors. Without parent or window IDs, depth cannot establish the focused node's ancestry. */
function attributeFocus(nodes: readonly StructuredNode[]): FocusAttribution {
  let resolved: string | null = null;
  let sawFocus = false;
  let sawUnattributed = false;
  for (const node of nodes) {
    if (!node.flags?.focused) continue;
    sawFocus = true;
    const pkg = packageFromResourceId(node.resource_id);
    if (!pkg) {
      sawUnattributed = true;
      continue;
    }
    if (resolved !== null && resolved !== pkg) return { state: "conflict" };
    resolved = pkg;
  }
  if (!sawFocus) return { state: "none" };
  if (sawUnattributed) return { state: "unattributed" };
  return resolved !== null
    ? { state: "resolved", package: resolved }
    : { state: "unattributed" };
}

export function deriveAndroidForegroundPackage(nodes: readonly StructuredNode[]): string | null {
  const focus = attributeFocus(nodes);
  return focus.state === "resolved" ? focus.package : null;
}

export function createCapture(mobile: MobileSession) {
  const {
    screenshotsBlocked, screenshotExposureError, deviceClock, ensureScrubRegistryComplete,
    takeEarlyScreenIo, driver, config, PHONE_DROP_STATUSES, waitForPhone, noteDeviceAnswer,
    noteCaptureForSaveHold, elementsShowRegisteredValue, redactSecretsFromNodes, egress,
    redactSecretsFromString, console, readPolicy, toolCallContext, activeToolCalls,
    notePostSettleRead, noteScreen, noteScreenRead, provenance, withWebRows, readElementIds,
    inputFocusByCapture, memoryState, journal, persistUiState, writeEvent,
  } = mobile;

  const PACKAGE_RE = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+$/;
  const ACTIVITY_RE = /^\.?[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$/;
  const packageByNodes = new WeakMap<readonly StructuredNode[], string>();

  function currentForegroundPackage(): string {
    return typeof readPolicy?.observedApp === "function"
      ? readPolicy.observedApp()
      : (readPolicy?.front?.at === mobile.deviceMutationSeq && readPolicy.front.observed === true ? readPolicy.front.app.trim() : "");
  }

  function captureApp(nodes: readonly StructuredNode[], packageName?: string): string {
    return packageName?.trim() || packageByNodes.get(nodes) || currentForegroundPackage();
  }

  function nodesPackage(nodes: readonly StructuredNode[], packageName?: string): string {
    const authoritative = captureApp(nodes, packageName);
    if (authoritative) return authoritative;
    const counts = new Map<string, number>();
    for (const n of nodes) {
      const pkg = packageFromResourceId(n.resource_id);
      if (pkg) counts.set(pkg, (counts.get(pkg) ?? 0) + 1);
    }
    let best = "";
    for (const [pkg, n] of counts) if (n > (counts.get(best) ?? 0)) best = pkg;
    return best;
  }

  function toFormatOptions(opts: CaptureOptions): FormatOptions {
    const fmt: FormatOptions = {};
    if (opts.verbosity) fmt.verbosity = opts.verbosity;
    if (opts.only) fmt.only = opts.only;
    return fmt;
  }

  async function captureUiViaSidecar(
    opts: CaptureOptions,
    signal?: AbortSignal,
    captureType: string = "sidecar_get_ui_state",
    options: { skipScrubHold?: boolean; afterReconnect?: boolean } = {},
  ): Promise<CaptureBundleResult> {
    const originalAt = new Date().toISOString();
    if (opts.screenshot && screenshotsBlocked()) {
      return { ok: false, error: screenshotExposureError, retryable: false };
    }
    await deviceClock.ready();
    if (!options.skipScrubHold) {
      const scrubHoldError = await ensureScrubRegistryComplete();
      if (scrubHoldError) {
        return { ok: false, error: scrubHoldError, retryable: false };
      }
    }
    const FETCH_TIMEOUT_MS = 20_000;
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new Error(`captureUiViaSidecar timed out after ${FETCH_TIMEOUT_MS}ms`)),
      FETCH_TIMEOUT_MS,
    );
    const onParentAbort = () => controller.abort(signal?.reason);
    if (signal) {
      if (signal.aborted) controller.abort(signal.reason);
      else signal.addEventListener("abort", onParentAbort, { once: true });
    }
    let outcome: CaptureOutcome;
    const readStarted = Date.now();
    const early = captureType === "sidecar_get_ui_state" ? takeEarlyScreenIo<CaptureOutcome>() : undefined;
    try {
      outcome = await (early ?? driver.guardedScreenRead({
        kind: "capture",
        request: { captureType, sessionId: config.session_id },
        signal: controller.signal,
      }));
    } catch (err) {
      if (err instanceof Error && err.name === "ReadRefused") {
        return { ok: false, error: err.message, retryable: false };
      }
      outcome = { answered: false, status: 0, error: err instanceof Error ? err.message : String(err) };
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onParentAbort);
    }
    if (!outcome.answered) {
      const { status, error } = outcome;
      if (signal?.aborted) return { ok: false, error: error || "aborted", retryable: false };
      const phone = (status === 0 || PHONE_DROP_STATUSES.has(status)) && !options.afterReconnect ? await waitForPhone(signal) : undefined;
      if (phone === "reconnected") return captureUiViaSidecar(opts, signal, captureType, { ...options, afterReconnect: true });
      return {
        ok: false,
        error: phone?.message ?? error,
        ...(status ? { status } : {}),
        ...(phone ? { code: phone.code, retryable: false } : {}),
      };
    }
    noteDeviceAnswer();
    const result = outcome.reply;
    if (result.error) return { ok: false, error: result.error };
    const readMs = Date.now() - readStarted;
    mobile.uiReadMsEstimate = mobile.uiReadMsEstimate === undefined ? readMs : Math.max(readMs, 0.7 * mobile.uiReadMsEstimate + 0.3 * readMs);

    const snapshotId = result.snapshot_id ?? "unknown";
    const keyboard = Array.isArray(result.nodes) ? result.nodes.filter((n) => n.input_method === true) : [];
    if (keyboard.length) result.nodes = result.nodes!.filter((n) => n.input_method !== true);
    await noteCaptureForSaveHold(elementsShowRegisteredValue(
      Array.isArray(result.nodes) ? result.nodes.filter((n) => n.offscreen !== true).map((n) => ({ x: n.bounds?.left ?? 0, y: n.bounds?.top ?? 0, texts: [n.text, n.content_desc] })) : [],
      [result.elements],
    ));
    const scrubbed: StructuredNode[] = Array.isArray(result.nodes)
      ? redactSecretsFromNodes(result.nodes)
      : [];
    const webRows = splitWebRows(scrubbed, (text) => egress.project(text));
    const under = paintedUnder(webRows.onScreen, typeof result.screen_width === "number" && typeof result.screen_height === "number"
      ? { width: result.screen_width, height: result.screen_height } : undefined);
    const nodes: StructuredNode[] = under.size ? webRows.onScreen.filter((_, k) => !under.has(k)) : webRows.onScreen;
    const screenDimensions = result.screen_dimensions ?? "unknown";

    const formatted = formatElements(nodes, toFormatOptions(opts));
    const useFallback = nodes.length === 0 && typeof result.elements === "string";
    const elements = useFallback
      ? redactSecretsFromString(result.elements ?? "")
      : formatted.elements;
    const elementCount = useFallback
      ? (typeof result.element_count === "number" ? result.element_count : 0)
      : formatted.element_count;
    const interactive = useFallback
      ? parseInteractiveElementsLegacy(elements)
      : buildIndexedElements(formatted.interactive, nodes);

    const packageName = typeof result.package_name === "string" && result.package_name.trim()
      ? result.package_name.trim()
      : undefined;
    if (packageName) packageByNodes.set(nodes, packageName);

    return {
      ok: true,
      bundle: {
        originalAt,
        snapshot_id: snapshotId,
        elements,
        element_count: elementCount,
        screen_dimensions: screenDimensions,
        screen_width: result.screen_width,
        screen_height: result.screen_height,
        ...(packageName ? { package_name: packageName } : {}),
        nodes,
        webRows: webRows.lines.length ? webRows : undefined,
        keyboard: keyboard.length ? keyboard : undefined,
        has_raw_tree: Array.isArray(result.nodes),
        interactive,
        options: opts,
      },
    };
  }

  async function probeForegroundPackage(
    signal?: AbortSignal,
    onNodes?: (read: AndroidNodesRead) => void,
  ): Promise<string | null> {
    const probe = await captureUiViaSidecar(
      { ui: true },
      signal,
      "sidecar_foreground_probe",
      { skipScrubHold: true },
    );
    if (!probe.ok) {
      onNodes?.({ ok: false, error: probe.error });
      console.warn(
        `[mobile-use] foreground probe failed (${probe.error}) — resolving without an app identifier (bound items will be refused)`,
      );
      return null;
    }
    if (onNodes) {
      onNodes(
        probe.bundle.has_raw_tree && probe.bundle.nodes.length > 0
          ? { ok: true, nodes: probe.bundle.nodes }
          : { ok: false, error: "UI capture returned no accessibility nodes" },
      );
    }
    return deriveAndroidForegroundPackage(probe.bundle.nodes);
  }

  async function probeForegroundApp(signal?: AbortSignal): Promise<string | null> {
    try {
      const id = foregroundId(await readPolicy.ask(signal));
      if (id) return id;
    } catch (e) {
      if (signal?.aborted) throw e;
    }
    console.warn("[mobile-use] foreground app unknown — resolving without an app identifier (bound items will be refused)");
    return null;
  }

  async function commitCaptureSideEffects(bundle: CaptureBundle): Promise<number> {
    const toolCallId = toolCallContext.getStore();
    const toolMetadata = toolCallId ? activeToolCalls.get(toolCallId) : undefined;
    const uiStateIndex = toolMetadata?.capturedUiStateIndices.length === 0 &&
      toolMetadata.expectedUiStateIndex !== null
      ? toolMetadata.expectedUiStateIndex
      : mobile.nextUiStateIndex++;
    toolMetadata?.capturedUiStateIndices.push(uiStateIndex);
    notePostSettleRead(mobile.postSettleSig(bundle.elements, bundle.interactive));
    if (bundle.package_name?.trim()) packageByNodes.set(bundle.nodes, bundle.package_name.trim());
    const verifiedApp = captureApp(bundle.nodes, bundle.package_name);
    const pkg = verifiedApp || nodesPackage(bundle.nodes, bundle.package_name);
    noteScreen(bundle.elements);
    noteScreenRead(bundle.elements, pkg);
    mobile.typedTaskUi = parseUi(bundle.elements) ?? mobile.typedTaskUi;
    provenance.noteScreen(bundle.nodes.filter((n) => !mobile.secretNode(n))
      .map((n) => ({ label: elementLabel(n.bounds), texts: [n.text ?? "", n.content_desc ?? ""] })));
    if (mobile.tapRowWatch) { mobile.tapRowNote = rowAfterTap(mobile.tapRowWatch, bundle.nodes); mobile.tapRowWatch = null; }
    mobile.lastInteractiveElements = bundle.interactive;
    mobile.androidOcrFallbackEls = [];
    mobile.lastAndroidScreenEls = null;
    mobile.lastCaptureNodes = bundle.nodes;
    mobile.captureCommitSeq++;
    mobile.lastCaptureKeyboard = bundle.keyboard ?? [];
    mobile.keyboardHint = keyboardHintAfterCapture(mobile.keyboardHint, bundle.nodes);
    mobile.lastCaptureSize = mobile.androidScreenSize(bundle.screen_dimensions, bundle.interactive);
    bundle.ids ??= withWebRows(readElementIds(bundle.elements, pkg, mobile.lastCaptureSize, resolverOf(bundle.nodes), scopeOf(bundle.nodes, mobile.lastCaptureSize), undefined, hintFields(bundle.nodes), Boolean(verifiedApp)), bundle.webRows);
    const inputFocus = mobile.inputFocusNodes(bundle);
    if (inputFocus) inputFocusByCapture.set(bundle.interactive, inputFocus);
    memoryState.lastSnapshotId = bundle.snapshot_id;
    mobile.lastCaptureSnapshot = {
      snapshot_id: bundle.snapshot_id,
      elements: bundle.elements,
      element_count: bundle.element_count,
      screen_dimensions: bundle.screen_dimensions,
    };
    journal("mobile-use-tool-result", {
      tool: "get_ui_state",
      details: {
        snapshot_id: bundle.snapshot_id,
        elements: bundle.elements,
        element_count: bundle.element_count,
        screen_dimensions: bundle.screen_dimensions,
        ui_state_index: uiStateIndex,
      },
    });
    const persisted = await persistUiState(uiStateIndex, bundle.nodes, bundle.originalAt);
    if (persisted) {
      writeEvent(
        "observe",
        {
          snapshot_id: bundle.snapshot_id,
          element_count: bundle.element_count,
          ui_state_index: uiStateIndex,
        },
        { stepIndex: uiStateIndex, originalAt: bundle.originalAt },
      );
    }
    return uiStateIndex;
  }

  return {
    captureUiViaSidecar, commitCaptureSideEffects, toFormatOptions, captureApp, nodesPackage, probeForegroundApp,
    probeForegroundPackage, PACKAGE_RE, ACTIVITY_RE,
  };
}
