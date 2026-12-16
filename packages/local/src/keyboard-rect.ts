import { isEditable, type StructuredNode } from "@lusor/format";
import type { SignalRect as ScrollRect } from "./scroll-signal.js";

const IME_PACKAGES: ReadonlySet<string> = new Set([
  "com.google.android.inputmethod.latin",
  "com.android.inputmethod.latin",
  "com.samsung.android.honeyboard",
  "com.sec.android.inputmethod",
  "com.touchtype.swiftkey",
]);

type ScreenSize = { width: number; height: number };

export function keyboardRect(nodes: readonly StructuredNode[], size: ScreenSize | undefined): ScrollRect | undefined {
  if (!size) return undefined;
  const union = (pick: (n: StructuredNode) => boolean): ScrollRect | undefined => {
    let r: ScrollRect | undefined;
    for (const n of nodes) {
      if (!n.bounds || !pick(n)) continue;
      const b = n.bounds;
      r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) } : { ...b };
    }
    return r && r.bottom >= size.height * 0.85 && r.bottom - r.top < size.height * 0.5 ? r : undefined;
  };
  return union((n) => n.input_method === true)
    ?? union((n) => IME_PACKAGES.has(/^([^:/]+):id\//.exec(n.resource_id ?? "")?.[1] ?? ""));
}

export type KeyboardHint = "typed" | "dismissed" | "none";

const DISMISS_VERBS: ReadonlySet<string> = new Set(["back", "home", "recent", "recents", "open_app", "start_app", "stop_app", "kill"]);
const DISMISS_KEY_CODES: ReadonlySet<number> = new Set([3, 4, 66, 84, 111, 160]);

export function keyboardHintAfterVerb(hint: KeyboardHint, verb: string, keyCode?: unknown): KeyboardHint {
  if (verb === "type" || verb === "clear") return "typed";
  if (DISMISS_VERBS.has(verb) || (verb === "key" && typeof keyCode === "number" && DISMISS_KEY_CODES.has(keyCode))) return "dismissed";
  return verb === "tap" && hint === "dismissed" ? "none" : hint;
}

export function keyboardHintAfterCapture(hint: KeyboardHint, nodes: readonly StructuredNode[]): KeyboardHint {
  return focusedEditableBottom(nodes) === undefined ? "none" : hint;
}

export function focusedEditableBottom(nodes: readonly StructuredNode[]): number | undefined {
  let bottom: number | undefined;
  for (const n of nodes) {
    if (n.flags.focused !== true || !n.bounds || !(isEditable(n) || n.class_name.includes("SearchAutoComplete"))) continue;
    bottom = Math.max(bottom ?? n.bounds.bottom, n.bounds.bottom);
  }
  return bottom;
}

export interface KeyboardGuard { rect: ScrollRect; focusedBottom: number | undefined }

const INFERRED_KEYBOARD_TOP = 0.52;

/** The keyboard a swipe must stay off: the IME's own bounds when the tree lists them, else (with a `hint`, Android only) the
 *  lower screen while a text field holds focus or text was typed and no key or screen change has dismissed it since. */
export function keyboardGuard(nodes: readonly StructuredNode[], size: ScreenSize | undefined, hint: KeyboardHint | null): KeyboardGuard | undefined {
  const focusedBottom = focusedEditableBottom(nodes);
  const exact = keyboardRect(nodes, size);
  if (exact) return { rect: exact, focusedBottom };
  if (!size || hint === null || hint === "dismissed" || (hint === "none" && focusedBottom === undefined)) return undefined;
  return { rect: { left: 0, top: Math.round(size.height * INFERRED_KEYBOARD_TOP), right: size.width, bottom: size.height }, focusedBottom };
}

export type SwipeLine = { startX: number; startY: number; endX: number; endY: number; durationMs?: unknown; catch_back_px?: unknown };

const KEYBOARD_MARGIN = 16, LEAST_TRAVEL = 80, TOP_SHARE = 0.14, FIELD_ROOM = 160, LEAST_MS = 120, CATCH_BACK_SHARE = 0.25;

/** `swipe` moved above the keyboard: a vertical swipe touching it keeps the most travel that fits between the top of the
 *  screen's content (below a focused field) and the keyboard, with a shorter swipe's duration and catch-back scaled to it. */
export function swipeOffKeyboard<S extends SwipeLine>(swipe: S, size: ScreenSize | undefined, guard: KeyboardGuard | undefined): S {
  if (!guard || !size) return swipe;
  const { rect: kb, focusedBottom } = guard;
  if (swipe.startX < kb.left || swipe.startX > kb.right) return swipe;
  const safeBottom = kb.top - KEYBOARD_MARGIN;
  const dy = swipe.endY - swipe.startY;
  if (Math.abs(swipe.endX - swipe.startX) > Math.abs(dy)) {
    if (swipe.startY < kb.top || safeBottom <= 0) return swipe;
    return { ...swipe, startY: safeBottom, endY: Math.max(0, Math.min(safeBottom, swipe.endY - (swipe.startY - safeBottom))) };
  }
  if (swipe.startY < kb.top && swipe.endY < kb.top) return swipe;
  let safeTop = Math.round(size.height * TOP_SHARE);
  if (focusedBottom !== undefined && focusedBottom < safeBottom - FIELD_ROOM) safeTop = Math.max(safeTop, focusedBottom + KEYBOARD_MARGIN);
  if (safeBottom - safeTop < LEAST_TRAVEL) return swipe;
  const span = Math.abs(dy);
  const travel = Math.min(span, safeBottom - safeTop);
  const placed = dy < 0 ? { startY: safeBottom, endY: safeBottom - travel } : { startY: safeBottom - travel, endY: safeBottom };
  const shortened = travel < span;
  return {
    ...swipe,
    ...placed,
    ...(shortened && typeof swipe.durationMs === "number" ? { durationMs: Math.max(LEAST_MS, Math.round(swipe.durationMs * travel / span)) } : {}),
    ...(typeof swipe.catch_back_px === "number" ? { catch_back_px: Math.min(swipe.catch_back_px, Math.round(travel * CATCH_BACK_SHARE)) } : {}),
  };
}
