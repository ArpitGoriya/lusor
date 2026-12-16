import type { ScreenReadOutcome, ScreenReadRequest } from "@lusor/local/device-driver";
import { passcodePrompt } from "@lusor/local/ios-rows";
import type { ReadMode } from "@lusor/local/read-gate";
import type { DeviceScreen, DeviceScreenElement } from "./device-screen.js";
import type { DeviceElement } from "./extensions/device-tools.js";
import { pngSize } from "./map-shot.js";
import type { Captured } from "./screen-reader.js";

export interface ScreenSize {
  width: number;
  height: number;
}

export interface ContentViewport {
  width: number;
  height: number;
  top: number;
  bottom: number;
}

export interface TreeBodyCheck {
  chromeOnly: boolean;
  empty: boolean;
  viewport: ContentViewport | null;
}

export interface TreeOcrFallbackDeps {
  platform: "ios" | "android";
  readMode: () => ReadMode;
  mayContinue: () => boolean;
  captureFrame: (signal: AbortSignal) => Promise<Captured | null>;
  readScreen: (request: ScreenReadRequest, signal: AbortSignal) => Promise<ScreenReadOutcome>;
  tapSpace: (frame: Pick<Captured, "data" | "displaySize">) => ScreenSize | null;
  redact: (text: string) => string;
  noteEvidence: (text: string) => void;
  onSaveHoldCheck?: (
    els: ReadonlyArray<{ x: number; y: number; texts: ReadonlyArray<string> }>,
    texts: ReadonlyArray<string>,
  ) => Promise<void>;
  log?: (fields: Record<string, unknown>) => void;
}

export interface TreeOcrFallbackInput {
  screen: DeviceScreen;
  els: readonly DeviceElement[];
  size: ScreenSize;
  tree?: string;
  blockedScreen?: boolean;
  signal?: AbortSignal;
}

export interface TreeOcrFallbackResult {
  screen: DeviceScreen;
  text: string;
  addedEls: DeviceElement[];
  size: ScreenSize;
}

const TOP_CHROME_SHARE = 0.16;
const TOP_CHROME_CAP_SHARE = 0.24;
const BOTTOM_CHROME_SHARE = 0.86;
const BOTTOM_CHROME_FLOOR_SHARE = 0.78;
const EMPTY_TOP_SHARE = 0.05;
const EMPTY_BOTTOM_SHARE = 0.97;
const OCR_FALLBACK_TIMEOUT_MS = 8_000;
const OCR_MIN_CONF = 0.4;
const LINE_ROW_TOLERANCE = 8;

const ROOT_OR_BAR_TYPE =
  /^(?:Application|Window|NavigationBar|TabBar|Toolbar|StatusBar|ActionBar|AppBar|BottomNavigationView|TabWidget)$/i;
const TOP_BAR_TYPE = /^(?:NavigationBar|StatusBar|SearchField|Toolbar|ActionBar|AppBar)$/i;
const TOP_BAR_RES = /(?:^|[/:_])(?:search|toolbar|action_bar|app_bar|nav_bar|navigation_bar|chrome_search)/i;
const BOTTOM_BAR_TYPE = /^(?:TabBar|Toolbar|BottomNavigationView|TabWidget)$/i;
const BOTTOM_BAR_RES = /(?:^|[/:_])(?:tab_bar|tabbar|bottom_nav|navigationBarBackground)/i;
const CONTAINER_TYPE =
  /^(?:Other|WebView|ScrollView|NestedScrollView|HorizontalScrollView|CollectionView|Table|Group|View|ViewGroup|FrameLayout|LinearLayout|RelativeLayout|ConstraintLayout|CoordinatorLayout|DrawerLayout|RecyclerView|ListView|GridView|ViewPager|ViewPager2|ScrollArea|LayoutArea|Cell)$/i;
const INTERACTIVE_BODY_TYPE =
  /^(?:TextField|SecureTextField|SearchField|EditText|TextView|Switch|Toggle|CheckBox|RadioButton|Slider|SeekBar|Stepper|PickerWheel|Picker|Key|Keyboard|Button|Link)$/i;
const SCROLL_BAR_TEXT = /\bscroll\s*bar\b/i;

const norm = (s: string): string => s.replace(/\s+/g, " ").trim().toLowerCase();

function resolvedSize(screen: DeviceScreen, size: ScreenSize): ScreenSize | null {
  if (size.width > 0 && size.height > 0) return size;
  let width = 0;
  let height = 0;
  for (const el of screen.elements) {
    if (!el.box) continue;
    if (el.box[2] > width) width = el.box[2];
    if (el.box[3] > height) height = el.box[3];
  }
  return width > 0 && height > 0 ? { width, height } : null;
}

export function contentViewport(screen: DeviceScreen, size: ScreenSize): ContentViewport | null {
  const dim = resolvedSize(screen, size);
  if (!dim) return null;
  const { width, height } = dim;
  const baseTop = Math.round(height * TOP_CHROME_SHARE);
  const topCap = Math.round(height * TOP_CHROME_CAP_SHARE);
  const baseBottom = Math.round(height * BOTTOM_CHROME_SHARE);
  const bottomFloor = Math.round(height * BOTTOM_CHROME_FLOOR_SHARE);

  let top = baseTop;
  let bottom = baseBottom;

  for (const el of screen.elements) {
    if (!el.box) continue;
    const [, t, , b] = el.box;
    if (b <= t) continue;
    const isTopBar = TOP_BAR_TYPE.test(el.type) || (el.res !== undefined && TOP_BAR_RES.test(el.res));
    if (isTopBar && t < height * 0.2 && b <= topCap) {
      top = Math.max(top, Math.round(b));
    }
    const isBottomBar = BOTTOM_BAR_TYPE.test(el.type) || (el.res !== undefined && BOTTOM_BAR_RES.test(el.res));
    if (isBottomBar && t >= bottomFloor && b > height * 0.82) {
      bottom = Math.min(bottom, Math.round(t));
    }
  }

  if (bottom <= top) {
    top = baseTop;
    bottom = baseBottom;
  }

  return { width, height, top, bottom };
}

export function isChromeOnlyOrEmptyScreen(screen: DeviceScreen, size: ScreenSize): TreeBodyCheck {
  if (screen.elements.length === 0) {
    return { chromeOnly: true, empty: true, viewport: contentViewport(screen, size) };
  }
  const viewport = contentViewport(screen, size);
  if (!viewport) {
    const hasNonRoot = screen.elements.some((el) => !ROOT_OR_BAR_TYPE.test(el.type));
    return { chromeOnly: !hasNonRoot, empty: !hasNonRoot, viewport: null };
  }
  const { width, height, top, bottom } = viewport;
  const bodySpan = Math.max(1, bottom - top);
  let hasChrome = false;

  for (const el of screen.elements) {
    if (ROOT_OR_BAR_TYPE.test(el.type)) {
      if (el.type !== "Application" && el.type !== "Window") hasChrome = true;
      continue;
    }
    const words = (el.text ?? "").trim() || (el.desc ?? "").trim() || (el.value ?? "").trim();
    if (words && SCROLL_BAR_TEXT.test(words)) continue;
    if (!el.box) continue;
    const l = Math.max(0, el.box[0]);
    const t = Math.max(0, el.box[1]);
    const r = Math.min(width, el.box[2]);
    const bt = Math.min(height, el.box[3]);
    if (r <= l || bt <= t) continue;

    const w = r - l;
    const h = bt - t;
    const cy = (t + bt) / 2;
    const isContainer = CONTAINER_TYPE.test(el.type);
    const isInteractive = INTERACTIVE_BODY_TYPE.test(el.type);
    const isLargeWrapper = isContainer && w >= width * 0.8 && h >= bodySpan * 0.55;
    if (isLargeWrapper) continue;

    if (cy <= top || cy >= bottom) {
      if (words || isInteractive) hasChrome = true;
      continue;
    }
    if (!words && !isInteractive) continue;
    return { chromeOnly: false, empty: false, viewport };
  }

  return { chromeOnly: true, empty: !hasChrome, viewport };
}

function boxesOverlap(a: readonly [number, number, number, number], b: readonly [number, number, number, number]): boolean {
  return Math.max(a[0], b[0]) < Math.min(a[2], b[2]) && Math.max(a[1], b[1]) < Math.min(a[3], b[3]);
}

function resolveTapSize(
  deps: Pick<TreeOcrFallbackDeps, "platform" | "tapSpace">,
  frame: Captured,
  inputSize: ScreenSize,
  px: ScreenSize | null,
): ScreenSize | null {
  const fromTapSpace = deps.tapSpace(frame);
  if (fromTapSpace && fromTapSpace.width > 0 && fromTapSpace.height > 0) return fromTapSpace;
  if (inputSize.width > 0 && inputSize.height > 0) return inputSize;
  if (px && px.width > 0 && px.height > 0) {
    if (deps.platform === "ios") {
      const unit = px.width >= 1000 ? 3 : 2;
      return { width: Math.round(px.width / unit), height: Math.round(px.height / unit) };
    }
    return frame.displaySize ?? px;
  }
  return null;
}

export async function enrichTreeWithOcr(
  deps: TreeOcrFallbackDeps,
  input: TreeOcrFallbackInput,
): Promise<TreeOcrFallbackResult | null> {
  // INVARIANT: Never capture frames or run OCR in tree-only mode or on blocked/passcode screens.
  if (deps.readMode() !== "hybrid") return null;
  if (!deps.mayContinue() || input.blockedScreen || input.signal?.aborted) return null;
  if (deps.platform === "ios" && input.tree && passcodePrompt(input.tree)) return null;

  const check = isChromeOnlyOrEmptyScreen(input.screen, input.size);
  if (!check.chromeOnly) return null;

  const timeout = AbortSignal.timeout(OCR_FALLBACK_TIMEOUT_MS);
  const bound = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;

  let frame: Captured | null;
  try {
    frame = await deps.captureFrame(bound);
  } catch (err) {
    if (input.signal?.aborted) throw err;
    return null;
  }
  if (!frame || !deps.mayContinue() || input.signal?.aborted) return null;

  const bytes = Buffer.from(frame.data, "base64");
  if (!bytes.length) return null;
  const px = pngSize(bytes.subarray(0, 32));
  const tap = resolveTapSize(deps, frame, input.size, px);
  if (!tap) return null;

  const scale = px
    ? Math.min(4, Math.max(1, deps.platform === "ios" ? px.width / tap.width : Math.max(1.5, px.width / 411)))
    : 2;

  let read: ScreenReadOutcome;
  try {
    read = await deps.readScreen(
      { image: new Uint8Array(bytes), mimeType: frame.mimeType, top: 0, bottom: 0, scale },
      bound,
    );
  } catch (err) {
    if (input.signal?.aborted) throw err;
    return null;
  }
  if (!read.answered || !deps.mayContinue() || input.signal?.aborted) return null;

  const rw = read.reply.w > 0 ? read.reply.w : (px?.width ?? tap.width);
  const rh = read.reply.h > 0 ? read.reply.h : (px?.height ?? tap.height);
  if (rw <= 0 || rh <= 0) return null;

  const sx = tap.width / rw;
  const sy = tap.height / rh;
  const viewport = check.viewport ?? contentViewport(input.screen, tap);
  const bandTop = check.empty || !viewport ? Math.round(tap.height * EMPTY_TOP_SHARE) : viewport.top;
  const bandBottom = check.empty || !viewport ? Math.round(tap.height * EMPTY_BOTTOM_SHARE) : viewport.bottom;

  const existingTextBoxes = input.screen.elements.flatMap((el) => {
    const label = norm((el.text ?? "").trim() || (el.desc ?? "").trim());
    return label && el.box ? [{ label, box: el.box }] : [];
  });

  const rawLines: Array<{ x: number; y: number; text: string }> = [];
  const kept: Array<{ text: string; box: [number, number, number, number] }> = [];

  for (const line of read.reply.lines) {
    if (typeof line.conf === "number" && line.conf < OCR_MIN_CONF) continue;
    const raw = line.text.trim();
    if (!raw) continue;
    const [x0, y0, x1, y1] = line.box;
    if (x1 <= x0 || y1 <= y0) continue;

    const left = Math.max(0, Math.min(tap.width, Math.round(x0 * sx)));
    const top = Math.max(0, Math.min(tap.height, Math.round(y0 * sy)));
    const right = Math.max(0, Math.min(tap.width, Math.round(x1 * sx)));
    const bottom = Math.max(0, Math.min(tap.height, Math.round(y1 * sy)));
    if (right <= left || bottom <= top) continue;

    rawLines.push({ x: left, y: top, text: raw });

    const cy = (top + bottom) / 2;
    if (cy < bandTop || cy > bandBottom) continue;

    const text = deps.redact(raw).trim();
    if (!text) continue;
    const box: [number, number, number, number] = [left, top, right, bottom];
    const normalized = norm(text);
    if (existingTextBoxes.some((ex) => ex.label === normalized && boxesOverlap(ex.box, box))) continue;
    kept.push({ text, box });
  }

  if (deps.onSaveHoldCheck && rawLines.length > 0) {
    await deps.onSaveHoldCheck(
      rawLines.map((l) => ({ x: l.x, y: l.y, texts: [l.text] })),
      rawLines.map((l) => l.text),
    );
  }
  if (!deps.mayContinue() || input.signal?.aborted) return null;
  if (kept.length === 0) return null;

  kept.sort((a, b) => (Math.abs(a.box[1] - b.box[1]) <= LINE_ROW_TOLERANCE ? a.box[0] - b.box[0] : a.box[1] - b.box[1]));

  deps.noteEvidence(kept.map((item) => item.text).join("\n"));

  const cls = deps.platform === "ios" ? "StaticText" : "TextView";
  let nextIndex = input.els.reduce((max, el) => Math.max(max, el.index ?? 0), 0);
  const addedScreenEls: DeviceScreenElement[] = kept.map((item) => ({
    type: cls,
    text: item.text,
    box: item.box,
  }));
  const addedEls: DeviceElement[] = kept.map((item) => ({
    index: ++nextIndex,
    label: item.text,
    desc: "",
    ident: "",
    cls,
    frame: [item.box[0], item.box[1], item.box[2] - item.box[0], item.box[3] - item.box[1]],
  }));

  const mergedScreen: DeviceScreen = {
    ...input.screen,
    elements: [...input.screen.elements, ...addedScreenEls],
  };

  deps.log?.({
    platform: deps.platform,
    empty: check.empty,
    tree_elements: input.screen.elements.length,
    ocr_merged: addedScreenEls.length,
  });

  return {
    screen: mergedScreen,
    text: JSON.stringify(mergedScreen),
    addedEls,
    size: tap,
  };
}

export function repeatScreenWithOcr(baseTree: string, addedEls: readonly DeviceElement[]): string {
  const ocrLines = addedEls
    .map((el) => (el.label || el.desc || "").replace(/\s+/g, " ").trim())
    .filter((text) => text.length > 0)
    .map((text) => `ocr: ${text}`);
  if (ocrLines.length === 0) return baseTree;
  return baseTree ? `${baseTree}\n${ocrLines.join("\n")}` : ocrLines.join("\n");
}
