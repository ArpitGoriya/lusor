import { inflateSync } from "node:zlib";
import { Guard } from "typebox/guard";
import type { DeviceProfile, DeviceRoute } from "./device-profile.js";
import { findKey, IOS_TREE, iosFlat, isIosTree, listBounds, listHeight, swipeStart, visibleRows, type WalkTree } from "./ios-rows.js";
import { MIN_OVERLAP_UNITS } from "./list-shift.js";
import type { IosSend } from "./crawl-walk.js";

export interface WalkShape { share: number; ms: number; catchAfterMs: number; catchHoldMs: number }
const SWIPE_TRAVEL_SHARE = 0.32, SWIPE_TRAVEL_MAX = 260, SWIPE_MIN_TRAVEL = 80, SWIPE_MS = 170;
const SWIPE_CATCH_AFTER_MS = 100, SWIPE_CATCH_HOLD_MS = 150;
export const IOS_DRAG_SHARE = 0.85;
const NATIVE_PAGE_SHARE = 0.8;
export const nativePageTravel = (listH: number) => NATIVE_PAGE_SHARE * listH / IOS_DRAG_SHARE;
/** About how many times its travel the WDA runner's caught flick (170 ms, caught 100 ms after the lift) carries a list. */
const IOS_FLICK_CARRY = 2.2;
/** The WDA route's caught flick's travel that moves a list `move`, at least the least swipe. */
export const flickTravel = (move: number) => Math.max(move / IOS_FLICK_CARRY, SWIPE_MIN_TRAVEL);
/** The WDA route's caught flick's travel that moves a page, about 80% of the list's band. */
export const flickPageTravel = (listH: number) => flickTravel(NATIVE_PAGE_SHARE * listH);
export { SWIPE_CATCH_AFTER_MS, SWIPE_CATCH_HOLD_MS, SWIPE_MS };
export { SWIPE_TRAVEL_MAX, SWIPE_MIN_TRAVEL };
export const IOS_SHAPE: WalkShape = { share: SWIPE_TRAVEL_SHARE, ms: SWIPE_MS, catchAfterMs: SWIPE_CATCH_AFTER_MS, catchHoldMs: SWIPE_CATCH_HOLD_MS };

export function iosFlick(full: string, startX: number, startY: number, up: boolean, H: number) {
  const travel = Math.min(Math.max(SWIPE_TRAVEL_SHARE * (listHeight(full, H) ?? H), SWIPE_MIN_TRAVEL), SWIPE_TRAVEL_MAX);
  const endY = Math.round(Math.min(Math.max(up ? startY - travel : startY + travel, 1), H - 1));
  return { startX, startY, endX: startX, endY, durationMs: SWIPE_MS, catch_after_ms: SWIPE_CATCH_AFTER_MS, catch_hold_ms: SWIPE_CATCH_HOLD_MS };
}

export function pageMove(P: WalkTree, S: WalkShape, full: string, dir: "down" | "up", W: number, H: number,
  o: { travel?: number; back?: boolean; held?: boolean; slow?: boolean; avoid?: number; flick?: boolean; span?: readonly [number, number]; scrollCapability?: DeviceProfile["scrollCapability"]; end?: boolean } = {}): { startX: number; startY: number; endX: number; endY: number; travel: number;
    keys: Record<string, number> } | { error: string } {
  const st = P.swipeStart(full, dir, W, H, o.avoid, o.span);
  if (typeof st === "string") return { error: `swipe refused: ${st}. Nothing was sent.` };
  const [startX, startY] = st;
  const keys = o.flick ? flickKeys(S) : o.slow ? SLOW_DRAG : o.held ? HELD_DRAG : pageMoveKeys(P, S, full, o.scrollCapability);
  let travel = o.travel;
  if (travel === undefined) {
    const list = listHeight(full, H, P);
    if (isIosTree(P) && keys === HELD_DRAG) {
      const span = list ?? Math.max(H * (1 - IOS_BOTTOM_BAR_SHARE) - IOS_NAV_BAR_BOTTOM, SWIPE_MIN_TRAVEL);
      travel = nativePageTravel(span);
    } else if (isIosTree(P) && "catch_after_ms" in keys && list !== null) {
      travel = flickPageTravel(list);
    } else {
      travel = Math.min(Math.max(S.share * (list ?? H), SWIPE_MIN_TRAVEL), SWIPE_TRAVEL_MAX);
    }
  }
  const shown = visibleRows(full, H, P, o.end);
  if (dir === "down") {
    const lowest = shown.length ? Math.max(...shown.map((c) => c.frame[1])) : null;
    if (lowest !== null) {
      const keepRow = lowest - listBounds(full, H, P)[0] - 30;
      const maxTravel = isIosTree(P) && keys === HELD_DRAG ? keepRow / IOS_DRAG_SHARE : keepRow;
      travel = Math.max(Math.min(travel, maxTravel), SWIPE_MIN_TRAVEL);
    }
    travel = Math.min(travel, startY - 60);
  } else travel = Math.min(travel, H - 60 - startY);
  if (travel < SWIPE_MIN_TRAVEL) return { error: o.back
    ? `swipe refused: the swipe back up (no row seen before the swipe down showed after it) has only ${Math.round(travel)} pt of travel from where it can start, under the least of ${SWIPE_MIN_TRAVEL} pt. Nothing was sent.`
    : `swipe refused: only ${Math.round(travel)} pt of travel keeps a row on the screen. Nothing was sent.` };
  return { startX, startY, endX: startX, endY: Math.round(dir === "down" ? startY - travel : startY + travel), travel, keys };
}

export function pageMoveKeys(P: WalkTree, S: WalkShape, full: string, scrollCapability?: DeviceProfile["scrollCapability"]): Record<string, number> {
  if (scrollCapability === "plain_swipe") return {};
  if (isIosTree(P) && scrollCapability !== undefined) return scrollCapability === "caught_flick" ? flickKeys(S) : HELD_DRAG;
  return isIosTree(P) && iosFlat(full) ? HELD_DRAG : flickKeys(S);
}

export const flickKeys = (S: WalkShape): Record<string, number> => ({ durationMs: S.ms, catch_after_ms: S.catchAfterMs, catch_hold_ms: S.catchHoldMs });

export const ANDROID_UNITS_WIDE = 411;
export const ANDROID_SHAPE: WalkShape = { share: 0.26, ms: 110, catchAfterMs: 280, catchHoldMs: 150 };
export const FLICK_GLIDE = 3;
const ANDROID_PAGE_SHARE = 0.8, ANDROID_FLICK_GLIDE_UNITS = 238, ANDROID_FLICK_UNITS_PER_MS = 1.47, ANDROID_PAGE_MIN_DRAG_UNITS = 48;
const SLOW_DRAG_GLIDE = 1.15;
export const SLOW_DRAG_PAGE_SHARE = ANDROID_PAGE_SHARE / SLOW_DRAG_GLIDE;

export const androidUnit = (width: number, height: number) => Math.min(width, height) / ANDROID_UNITS_WIDE;

type PageSwipe = { startX: number; startY: number; endX: number; endY: number; durationMs: number };
type AndroidFlick = PageSwipe & { catch_after_ms: number; catch_hold_ms: number };

export const androidUpStart = (W: number, H: number) => Math.round(220 * androidUnit(W, H));

export function androidHeldDrag(dir: "down" | "up", W: number, H: number, travel?: number): PageSwipe & { hold_end_ms: number; stealth: false } {
  const d = androidUnit(W, H);
  const top = Math.round(100 * d), bottom = H - Math.round(48 * d);
  const move = (travel ?? 0.8 * (bottom - top)) + 12 * d;
  const startY = dir === "down" ? Math.round(H * 0.85) : androidUpStart(W, H);
  const endY = Math.round(dir === "down" ? Math.max(top, startY - move) : Math.min(bottom, startY + move));
  return { startX: Math.round(W / 2), startY, endX: Math.round(W / 2), endY, durationMs: 300, hold_end_ms: 150, stealth: false };
}

export function androidCaughtFlick(dir: "down" | "up", W: number, H: number, travel?: number, start?: number): AndroidFlick;
export function androidCaughtFlick(dir: "down" | "up", W: number, H: number, travel: "page"): AndroidFlick | null;
export function androidCaughtFlick(dir: "down" | "up", W: number, H: number, travel?: number | "page", start?: number): AndroidFlick | null {
  const d = androidUnit(W, H);
  const top = Math.round(100 * d), bottom = H - Math.round(48 * d);
  const startY = start ?? (dir === "down" ? Math.round(H * 0.85) : androidUpStart(W, H));
  const caught = { catch_after_ms: ANDROID_SHAPE.catchAfterMs, catch_hold_ms: ANDROID_SHAPE.catchHoldMs };
  if (travel === "page") {
    const drag = ANDROID_PAGE_SHARE * (bottom - top) - ANDROID_FLICK_GLIDE_UNITS * d;
    if (drag < ANDROID_PAGE_MIN_DRAG_UNITS * d) return null;
    const endY = Math.round(dir === "down" ? Math.max(top, startY - drag) : Math.min(bottom, startY + drag));
    return { startX: Math.round(W / 2), startY, endX: Math.round(W / 2), endY, durationMs: Math.round(drag / (ANDROID_FLICK_UNITS_PER_MS * d)), ...caught };
  }
  const room = dir === "down" ? startY - 60 * d : H - 60 * d - startY;
  const drag = Math.min(Math.max((travel ?? bottom - top - 1.25 * MIN_OVERLAP_UNITS * d) / FLICK_GLIDE, SWIPE_MIN_TRAVEL * d), room);
  return { startX: Math.round(W / 2), startY, endX: Math.round(W / 2), endY: Math.round(dir === "down" ? startY - drag : startY + drag),
    durationMs: ANDROID_SHAPE.ms, ...caught };
}

function androidSlowDrag(dir: "down" | "up", W: number, H: number, ms: number, travel?: number, start?: number): PageSwipe & { stealth: false } {
  const d = androidUnit(W, H);
  const top = Math.round(100 * d), bottom = H - Math.round(48 * d);
  const startY = start ?? (dir === "down" ? Math.round(H * 0.85) : androidUpStart(W, H));
  const drag = Math.min(Math.min(travel ?? Infinity, ANDROID_PAGE_SHARE * (bottom - top)) / SLOW_DRAG_GLIDE, dir === "down" ? startY - top : bottom - startY);
  return { startX: Math.round(W / 2), startY, endX: Math.round(W / 2), endY: Math.round(dir === "down" ? startY - drag : startY + drag), durationMs: ms, stealth: false };
}

export function androidPlainSwipe(dir: "down" | "up", W: number, H: number, start?: number): PageSwipe {
  const half = Math.round(0.15 * H), mid = Math.round(H / 2);
  const startY = start ?? (dir === "down" ? mid + half : mid - half);
  const endY = dir === "down" ? Math.max(Math.round(0.1 * H), startY - 2 * half) : Math.min(Math.round(0.9 * H), startY + 2 * half);
  return { startX: Math.round(W / 2), startY, endX: Math.round(W / 2), endY, durationMs: 300 };
}

export const IOS_BOTTOM_BAR_SHARE = 0.15;
export const IOS_NAV_BAR_BOTTOM = 110;
export function clearOfBottomBar(y: number, H: number): number {
  return Math.min(Math.round(y), Math.floor(H * (1 - IOS_BOTTOM_BAR_SHARE)) - 1);
}

export const ANDROID_CATCH_BACK_PX = 110;
const CAUGHT_SEND = { catch_back_px: ANDROID_CATCH_BACK_PX, async: true, stealth: false } as const;

type ScrollDirection = "up" | "down" | "left" | "right";
/** `from`: start the move inside `span`, at another start than `avoid` where one is clear (`swipeStart`). On an iPhone, a move
 *  that fits from no start inside `span` is refused with nothing sent. */
type PageMoveRoute = { by: "device" } | { by: "scrape"; move?: number; from?: { avoid?: number; span: readonly [number, number] } };
export interface PageScroll { params: Record<string, unknown>; guarded: boolean; measured?: true; caught?: true }

export const crossScreen = (dir: ScrollDirection, W: number, H: number) => ({
  startX: Math.round(dir === "down" || dir === "up" ? W / 2 : W * (dir === "right" ? 0.75 : 0.25)),
  startY: Math.round(dir === "left" || dir === "right" ? H / 2 : H * (dir === "down" ? 0.75 : 0.25)),
  endX: Math.round(dir === "down" || dir === "up" ? W / 2 : W * (dir === "right" ? 0.25 : 0.75)),
  endY: Math.round(dir === "left" || dir === "right" ? H / 2 : H * (dir === "down" ? 0.25 : 0.75)),
});
const clearOfBar = <T extends { startY: number; endY: number }>(p: T, H: number): T =>
  ({ ...p, startY: clearOfBottomBar(p.startY, H), endY: clearOfBottomBar(p.endY, H) });

export function planPageScroll(profile: DeviceProfile, dir: ScrollDirection, size: { width: number; height: number }, tree: string,
  route: PageMoveRoute): PageScroll {
  const { width: W, height: H } = size;
  const move = route.by === "scrape" ? route.move : undefined;
  const from = route.by === "scrape" ? route.from : undefined;
  if (profile.platform === "ios") {
    if (dir === "down" || dir === "up") {
      const flick = profile.scrollCapability === "caught_flick";
      const held = profile.scrollCapability === "held_drag";
      const list = listHeight(tree, H) ?? H * (1 - IOS_BOTTOM_BAR_SHARE) - IOS_NAV_BAR_BOTTOM;
      const page = move !== undefined ? (flick ? flickTravel(move) : move / IOS_DRAG_SHARE)
        : flick ? flickPageTravel(list)
        : held ? nativePageTravel(list)
        : undefined;
      const plan = (start: { avoid?: number; span?: readonly [number, number] }) =>
        pageMove(IOS_TREE, IOS_SHAPE, tree, dir, W, H, {
          ...(page === undefined ? {} : { travel: page }),
          ...(flick ? { flick: true } : held ? { held: true } : {}),
          ...start,
          scrollCapability: profile.scrollCapability,
        });
      const m = plan(from ?? {});
      if (!("error" in m)) {
        const planned = clearOfBar({ startX: m.startX, startY: m.startY, endX: m.endX, endY: m.endY }, H);
        return { guarded: false, measured: true, ...(flick ? { caught: true as const } : {}), params: { ...planned, ...m.keys } };
      }
      if ((route.by === "scrape" && flick) || from) throw new Error(`the list was not moved: ${m.error}`);
      const startX = Math.round(W / 2);
      const startY = dir === "down" ? Math.round(H * 0.75) : Math.round(H * 0.25);
      const room = dir === "down" ? startY - 60 : H - 60 - startY;
      const travel = Math.max(Math.min(page ?? room, room), SWIPE_MIN_TRAVEL);
      const endY = Math.round(Math.min(Math.max(dir === "down" ? startY - travel : startY + travel, 1), H - 1));
      const planned = clearOfBar({ startX, startY, endX: startX, endY }, H);
      const keys = flick ? flickKeys(IOS_SHAPE) : held ? HELD_DRAG : {};
      return { guarded: false, measured: true, ...(flick ? { caught: true as const } : {}), params: { ...planned, ...keys } };
    }
    return { params: clearOfBar(crossScreen(dir, W, H), H), guarded: false };
  }
  if (dir === "left" || dir === "right") return { params: crossScreen(dir, W, H), guarded: false };
  const caught = profile.scrollCapability === "caught_flick";
  if (route.by === "scrape") {
    const st = from ? swipeStart(tree, dir, W, H, from.avoid, from.span) : undefined;
    const start = Array.isArray(st) ? st[1] : undefined;
    return caught ? { guarded: true, params: { ...androidCaughtFlick(dir, W, H, move, start), ...CAUGHT_SEND } }
      : { guarded: false, params: profile.slowDragMs ? androidSlowDrag(dir, W, H, profile.slowDragMs, move, start) : androidPlainSwipe(dir, W, H, start) };
  }
  const page = caught ? androidCaughtFlick(dir, W, H, "page") : null;
  if (page) return { guarded: true, params: { ...page, ...CAUGHT_SEND } };
  if (profile.canHoldDrag) return { guarded: false, params: androidHeldDrag(dir, W, H) };
  if (caught) return { guarded: true, params: { ...crossScreen(dir, W, H), ...flickKeys(IOS_SHAPE), ...CAUGHT_SEND } };
  return { guarded: false, params: androidPlainSwipe(dir, W, H) };
}

export function agentSwipeFlick(route: DeviceRoute, tree: string, startX: number, startY: number, up: boolean, H: number) {
  if (route === "ios_native" || route === "ios_link") {
    const list = listHeight(tree, H) ?? H * (1 - IOS_BOTTOM_BAR_SHARE) - IOS_NAV_BAR_BOTTOM;
    const room = up ? startY - 60 : H - 60 - startY;
    const travel = Math.max(Math.min(nativePageTravel(list), room), SWIPE_MIN_TRAVEL);
    const endY = Math.round(Math.min(Math.max(up ? startY - travel : startY + travel, 1), H - 1));
    return { startX, startY, endX: startX, endY, ...HELD_DRAG };
  }
  const f = iosFlick(tree, startX, startY, up, H);
  const list = route === "ios_wda" && !iosFlat(tree) ? listHeight(tree, H) : null;
  if (list === null) return f;
  const travel = flickPageTravel(list);
  return { ...f, endY: Math.round(Math.min(Math.max(up ? startY - travel : startY + travel, 1), H - 1)) };
}

export const HELD_DRAG = { durationMs: 400, hold_ms: 300 } as const;
const SLOW_DRAG = { durationMs: 1200, hold_ms: 300 } as const;

export function pageReadSwipe(P: WalkTree, S: WalkShape, full: string, H: number, caught: boolean, x: number, y: number, scrollCapability?: DeviceProfile["scrollCapability"]): Record<string, number> {
  const flick = scrollCapability === "plain_swipe" ? false : !isIosTree(P) || caught || (isIosTree(P) && scrollCapability === "caught_flick");
  const travel = scrollCapability !== "plain_swipe" && (caught || (isIosTree(P) && scrollCapability === "caught_flick"))
    ? Math.min(flickPageTravel(listHeight(full, H, P) ?? H), y - 60)
    : flick ? (0.8 * H) / FLICK_GLIDE : H * 0.4;
  const keys = flick ? flickKeys(S) : scrollCapability === "held_drag" ? HELD_DRAG : scrollCapability === "plain_swipe" ? { durationMs: 300 } : iosFlat(full) ? HELD_DRAG : { durationMs: 300 };
  return { startX: x, startY: y, endX: x, endY: y - Math.round(travel), ...keys };
}

export type SwipeProof = { kind: "moved" } | { kind: "edge" } | { kind: "unproven"; reason: string };

type SwipeStep = (dir: "up" | "down", held: boolean) => Promise<{ answer: IosSend; moved: boolean }>;

const notConfirmed = (answer: IosSend): string | null => {
  if (!answer.ok) return answer.error;
  if (JSON.stringify(answer.body).includes("input_unconfirmed")) return "input_unconfirmed";
  const skipped = findKey(answer.body, "catch_skipped");
  if (skipped) return `catch_skipped: ${String(findKey(answer.body, "reason") ?? skipped)}`;
  const hold = findKey(answer.body, "hold");
  if (!Guard.IsObject(hold)) return null;
  if (typeof hold.retransmits === "number" && hold.retransmits > 0) return `the drag's input was resent ${hold.retransmits} time(s) on its way to the phone`;
  if (hold.honoured === false) return `the drag's hold was not honoured${typeof hold.dropped === "string" ? ` (${hold.dropped})` : ""}`;
  return hold.dropped === "slow_touch_down" ? "the drag's touch-down reached the phone late" : null;
};
export const unconfirmed = (answer: IosSend): boolean => notConfirmed(answer) !== null;

export const STILL_MOVING: IosSend = { ok: false, error: "still moving after the drag" };

export async function swipeProof(dir: "up" | "down", step: SwipeStep): Promise<SwipeProof> {
  let refused = false;
  for (let held = false; ; held = true) {
    const { answer, moved } = await step(dir, held);
    if (moved) return { kind: "moved" };
    if (!unconfirmed(answer)) return { kind: "edge" };
    if (refused) {
      return { kind: "unproven", reason: `two swipes toward the list's ${dir === "up" ? "top" : "end"} were not confirmed by the phone (${notConfirmed(answer)})` };
    }
    refused = true;
  }
}

export const PAGE_TOL = 6;

export type PageDir = "down" | "up";
interface PageRow { sig: string; top: number; bottom: number; partial: boolean }
export interface PageList { ctop: number; cbottom: number; cleft: number; cright: number; rows: PageRow[] }

export type ListEnd = "down" | "up";

export interface Rect { left: number; top: number; right: number; bottom: number }

export const SPARSE_CONTENT_LINES = 3;
const PIXEL_DELTA = 24;
export const PIXEL_MOVED_FRACTION = 0.02;

export const CANVAS_CLASS = /WebView|MapView|SurfaceView|TextureView|GLSurface|Canvas|^Map$|^WebView$/i;

const NUM = String.raw`(-?\d+(?:\.\d+)?)`;
const ANDROID_BOUNDS = new RegExp(String.raw`\[${NUM},${NUM}\]\[${NUM},${NUM}\]\s*$`);
const IOS_FRAME = new RegExp(String.raw`\{\{\s*${NUM}\s*,\s*${NUM}\s*\}\s*,\s*\{\s*${NUM}\s*,\s*${NUM}\s*\}\}`);

export function lineRect(line: string): Rect | undefined {
  const a = ANDROID_BOUNDS.exec(line);
  if (a) return { left: Number(a[1]), top: Number(a[2]), right: Number(a[3]), bottom: Number(a[4]) };
  const i = IOS_FRAME.exec(line);
  if (i) return { left: Number(i[1]), top: Number(i[2]), right: Number(i[1]) + Number(i[3]), bottom: Number(i[2]) + Number(i[4]) };
  return undefined;
}

const sameRect = (a: Rect, b: Rect) => a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom;
const contains = (r: Rect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

export function listingLines(text: string): string[] {
  const t = text.trim();
  if (!t.startsWith("{")) return text.split("\n");
  let parsed: unknown;
  try { parsed = JSON.parse(t); } catch { return text.split("\n"); }
  if (!Guard.IsObject(parsed) || !Array.isArray(parsed.elements)) return text.split("\n");
  const line = (o: unknown): string | null => {
    if (!Guard.IsObject(o) || !Array.isArray(o.box) || o.box.length < 4) return null;
    const [left, top, right, bottom] = o.box.slice(0, 4).map(Number);
    if (![left, top, right, bottom].every(Number.isFinite)) return null;
    const words = [o.text, o.desc, o.value].filter((w): w is string => typeof w === "string" && w.trim() !== "");
    return `${typeof o.type === "string" ? o.type : "Other"}, {{${left}, ${top}}, {${right - left}, ${bottom - top}}}` +
      (words.length ? `, label: '${words.join(" ")}'` : "");
  };
  return parsed.elements.map(line).filter((l) => l !== null);
}

const FEED_PHRASES = ["you may also like", "you might also like", "猜你喜欢", "你可能还喜欢"];
const FEED_TITLE_MAX_WORDS = 10;
const LINE_LABEL = /\/>\s*"((?:[^"\\]|\\.)*)"|\blabel: '(.*?)'(?=, [A-Za-z][\w ]*:|(?: · e\d+)?\s*$)/;

export function feedHeader(lines: readonly string[], middle: number): string | undefined {
  for (const line of lines) {
    const r = lineRect(line);
    if (!r || (r.top + r.bottom) / 2 < middle) continue;
    const m = LINE_LABEL.exec(line);
    const label = (m?.[1] ?? m?.[2] ?? "").replace(/\s+/g, " ").trim();
    if (!label || (label.match(/\p{Script=Han}|[^\s\p{Script=Han}]+/gu)?.length ?? 0) > FEED_TITLE_MAX_WORDS) continue;
    const lower = label.toLowerCase();
    if (FEED_PHRASES.some((p) => lower.includes(p))) return label;
  }
  return undefined;
}

export const feedStart = (title: string) => `a recommendations feed starts at ${JSON.stringify(title)}: the page's content ends above it`;

export function regionContent(tree: string, region: Rect): string[] {
  const out: string[] = [];
  for (const raw of listingLines(tree)) {
    const r = lineRect(raw);
    if (!r || sameRect(r, region)) continue;
    if (!contains(region, (r.left + r.right) / 2, (r.top + r.bottom) / 2)) continue;
    out.push(raw.replace(/^\s*\[\d+\]\s*/, "").trim());
  }
  return out.sort();
}

const SCREENSHOT_JITTER = 3;

const isScreenshotListing = (text: string) => {
  try {
    const parsed: unknown = JSON.parse(text);
    return Guard.IsObject(parsed) && parsed.source === "screenshot";
  } catch { return false; }
};

const nearRect = (a: Rect, b: Rect) =>
  Math.abs(a.left - b.left) <= SCREENSHOT_JITTER && Math.abs(a.top - b.top) <= SCREENSHOT_JITTER &&
  Math.abs(a.right - b.right) <= SCREENSHOT_JITTER && Math.abs(a.bottom - b.bottom) <= SCREENSHOT_JITTER;

const sameElement = (a: string, b: string) => {
  const ra = lineRect(a), rb = lineRect(b);
  return ra !== undefined && rb !== undefined && a.replace(IOS_FRAME, "") === b.replace(IOS_FRAME, "") && nearRect(ra, rb);
};

export function treeMovement(before: string, after: string, region: Rect): "moved" | "unchanged" {
  const a = regionContent(before, region);
  const b = regionContent(after, region);
  if (a.length !== b.length) return "moved";
  if (!isScreenshotListing(before) || !isScreenshotListing(after)) return a.every((l, k) => l === b[k]) ? "unchanged" : "moved";
  const unmatched = [...b];
  for (const line of a) {
    const k = unmatched.findIndex((other) => sameElement(line, other));
    if (k < 0) return "moved";
    unmatched.splice(k, 1);
  }
  return "unchanged";
}

const IOS_SCROLLERS = /^(?:Table|CollectionView|ScrollView|WebView|Map)\b/;
const lineKind = (line: string) => line.replace(/^\s*\[\d+\]\s*/, "").trim();

export function iosContainer(tree: string, x: number, y: number): Rect | undefined {
  let best: Rect | undefined;
  for (const raw of listingLines(tree)) {
    if (!IOS_SCROLLERS.test(lineKind(raw))) continue;
    const r = lineRect(raw);
    if (!r || !contains(r, x, y)) continue;
    if (!best || (r.right - r.left) * (r.bottom - r.top) < (best.right - best.left) * (best.bottom - best.top)) best = r;
  }
  return best;
}

export function pathRegion(swipe: { startX: number; startY: number; endX: number; endY: number }, size: { width: number; height: number }): Rect {
  const padX = Math.abs(swipe.endX - swipe.startX) < Math.abs(swipe.endY - swipe.startY) ? size.width / 4 : 0;
  const padY = padX === 0 ? size.height / 4 : 0;
  return {
    left: Math.max(0, Math.min(swipe.startX, swipe.endX) - padX),
    top: Math.max(0, Math.min(swipe.startY, swipe.endY) - padY),
    right: Math.min(size.width, Math.max(swipe.startX, swipe.endX) + padX),
    bottom: Math.min(size.height, Math.max(swipe.startY, swipe.endY) + padY),
  };
}

interface Raster { width: number; height: number; channels: number; data: Buffer }

function decodePng(png: Buffer): Raster | undefined {
  try {
    if (png.length < 33 || png.readUInt32BE(0) !== 0x89504e47) return undefined;
    let width = 0, height = 0, channels = 0;
    const idat: Buffer[] = [];
    for (let p = 8; p + 8 <= png.length;) {
      const len = png.readUInt32BE(p);
      const type = png.toString("latin1", p + 4, p + 8);
      const body = png.subarray(p + 8, p + 8 + len);
      if (type === "IHDR") {
        width = body.readUInt32BE(0);
        height = body.readUInt32BE(4);
        const depth = body[8], color = body[9], interlace = body[12];
        if (depth !== 8 || interlace !== 0 || (color !== 2 && color !== 6)) return undefined;
        channels = color === 2 ? 3 : 4;
      } else if (type === "IDAT") idat.push(body);
      else if (type === "IEND") break;
      p += 12 + len;
    }
    if (!width || !height || idat.length === 0 || width * height > 40_000_000) return undefined;
    const raw = inflateSync(Buffer.concat(idat));
    const stride = width * channels;
    if (raw.length < (stride + 1) * height) return undefined;
    const out = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
      const filter = raw[y * (stride + 1)]!;
      const src = y * (stride + 1) + 1;
      const row = y * stride;
      for (let x = 0; x < stride; x++) {
        const a = x >= channels ? out[row + x - channels]! : 0;
        const b = y > 0 ? out[row - stride + x]! : 0;
        const c = x >= channels && y > 0 ? out[row - stride + x - channels]! : 0;
        let v = raw[src + x]!;
        if (filter === 1) v += a;
        else if (filter === 2) v += b;
        else if (filter === 3) v += (a + b) >> 1;
        else if (filter === 4) {
          const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
          v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        } else if (filter !== 0) return undefined;
        out[row + x] = v & 255;
      }
    }
    return { width, height, channels, data: out };
  } catch {
    return undefined;
  }
}

export function regionPixelChange(before: Buffer, after: Buffer, region: Rect, size: { width: number; height: number }): number | undefined {
  const a = decodePng(before);
  const b = decodePng(after);
  if (!a || !b || a.width !== b.width || a.height !== b.height || size.width <= 0 || size.height <= 0) return undefined;
  const sx = a.width / size.width;
  const sy = a.height / size.height;
  const x0 = Math.max(0, Math.floor(region.left * sx)), x1 = Math.min(a.width, Math.ceil(region.right * sx));
  const y0 = Math.max(0, Math.floor(region.top * sy)), y1 = Math.min(a.height, Math.ceil(region.bottom * sy));
  if (x1 <= x0 || y1 <= y0) return undefined;
  let changed = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * a.width + x) * a.channels;
      if (Math.abs(a.data[i]! - b.data[i]!) > PIXEL_DELTA || Math.abs(a.data[i + 1]! - b.data[i + 1]!) > PIXEL_DELTA || Math.abs(a.data[i + 2]! - b.data[i + 2]!) > PIXEL_DELTA) changed++;
    }
  }
  return changed / ((x1 - x0) * (y1 - y0));
}
