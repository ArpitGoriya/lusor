import { parseTree, cut } from "./element-ids.js";

type Parsed = ReturnType<typeof parseTree>["nodes"];
type Rect = [number, number, number, number];

const CHECKABLE = /(?:Switch|CheckBox|RadioButton|ToggleButton|CompoundButton)$/;
export const SYSTEM_RID = /^(?:statusBarBackground|navigationBarBackground)$/;

const area = (b: Rect): number => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
const inside = (p: { x: number; y: number }, b: Rect, m = 0): boolean => p.x >= b[0] - m && p.x <= b[2] + m && p.y >= b[1] - m && p.y <= b[3] + m;

export function subtree(nodes: Parsed, i: number, out: number[] = []): number[] {
  out.push(i);
  for (const k of nodes[i]!.kids) subtree(nodes, k, out);
  return out;
}

const IOS_BACK_RID = /^(?:BackButton|nav_back_button)$/i;
const IOS_BACK_LABEL = /^(?:back|navigate up)$/i;
const IOS_BACK_CONTAINER = /^(?:Application|Window|NavigationBar|TabBar|Toolbar|ScrollView|Table|CollectionView|WebView|List|Cell|Sheet|Alert)$/;
const IOS_BACK_BODY_ANCESTOR = /^(?:WebView|ScrollView|Table|CollectionView|List)$/;
const IOS_BACK_LABEL_CLS = /^(?:Button|Image|Link)$/;
const IOS_BACK_MAX_LEFT = 60;
const IOS_BACK_MAX_TOP = 120;
const IOS_BACK_MAX_WIDTH = 160;
const IOS_BACK_LABEL_MAX_WIDTH = 120;
const IOS_BACK_MAX_HEIGHT = 80;

export function iosBackButton(tree: string): { x: number; y: number; b: { left: number; top: number; right: number; bottom: number }; label: string } | null {
  const { nodes, ios } = parseTree(tree);
  if (!ios) return null;
  const root = nodes[0];
  const scr = root?.b && (root.cls === "Application" || root.cls === "Window"
    || (root.b[2] - root.b[0] >= 200 && root.b[3] - root.b[1] >= 400))
    ? root.b
    : null;
  const inBodyContainer = (x: Parsed[number]): boolean => {
    for (let p = x.parent; p >= 0; p = nodes[p]!.parent) {
      if (IOS_BACK_BODY_ANCESTOR.test(nodes[p]!.cls)) return true;
    }
    return false;
  };
  const inTopLeftNav = (x: Parsed[number], maxWidth: number): boolean => {
    if (!x.b || IOS_BACK_CONTAINER.test(x.cls) || inBodyContainer(x)) return false;
    const [l, t, r, b] = x.b;
    const w = r - l, h = b - t;
    if (w < 8 || h < 8 || w > maxWidth || h > IOS_BACK_MAX_HEIGHT) return false;
    if (l < 0 || t < 0 || l > IOS_BACK_MAX_LEFT || t > IOS_BACK_MAX_TOP) return false;
    if (scr && (l < scr[0] || t < scr[1] || r > scr[2] || b > scr[3] || w > (scr[2] - scr[0]) * 0.45)) return false;
    return true;
  };
  const n = nodes.find((x) => x.rid === "BackButton" && inTopLeftNav(x, IOS_BACK_MAX_WIDTH))
    ?? nodes.find((x) => IOS_BACK_RID.test(x.rid) && inTopLeftNav(x, IOS_BACK_MAX_WIDTH))
    ?? nodes.find((x) => IOS_BACK_LABEL_CLS.test(x.cls)
      && (IOS_BACK_LABEL.test((x.label ?? "").trim()) || IOS_BACK_LABEL.test(x.text.trim()))
      && inTopLeftNav(x, IOS_BACK_LABEL_MAX_WIDTH));
  if (!n?.b) return null;
  return { x: Math.round((n.b[0] + n.b[2]) / 2), y: Math.round((n.b[1] + n.b[3]) / 2), b: { left: n.b[0], top: n.b[1], right: n.b[2], bottom: n.b[3] }, label: n.text.trim() };
}

const IOS_TAP_CLEAR = 4;
const IOS_TAKES_TOUCH = /^(?:Button|Cell|Link|TextField|SecureTextField|SearchField|TextView|Key|Keyboard|Switch|Toggle|CheckBox|Slider|Stepper|SegmentedControl|PickerWheel|Picker|MenuItem|MenuButton|PopUpButton|TabBar|Toolbar|Sheet|Alert|Popover|Menu)$/;
const IOS_ON_TOP: Record<string, string> = { Key: "the keyboard", Keyboard: "the keyboard", TabBar: "the tab bar", Toolbar: "the toolbar" };
const IOS_BAR_MAX_HEIGHT = 120;
const iosOnTop = (n: { cls: string; b: Rect | null }): boolean =>
  n.cls in IOS_ON_TOP && (n.cls === "Key" || n.cls === "Keyboard" || (!!n.b && n.b[3]! - n.b[1]! <= IOS_BAR_MAX_HEIGHT));

export const SEARCH_GLASS_PAD = 16;
const SEARCH_BAR_REACH = 100;
export function searchGlassFrom(fieldTop: number, fieldBottom: number, top: number, bottom: number): number | null {
  return fieldBottom >= bottom - SEARCH_BAR_REACH && fieldTop > top + (bottom - top) / 2 && fieldTop < bottom ? fieldTop - SEARCH_GLASS_PAD : null;
}
export const IOS_BOTTOM_SEARCH_BAR = "the bottom search bar";
const IOS_GLASS_MIN_PART = 44;
export const underGlass = (glassTop: number, top: number, bottom: number) => bottom > glassTop && glassTop - Math.max(top, 0) < IOS_GLASS_MIN_PART;
const IOS_DRAG_HAZARD = /^(?:Switch|Toggle|Slider|Stepper|TextField|SecureTextField|TextView|SearchField|SegmentedControl|Link|Picker|PickerWheel|DatePicker|PageIndicator|Menu|MenuButton|PopUpButton|ComboBox|ColorWell|Key|Keyboard)$/;
const IOS_DRAG_MARGIN = 24, IOS_TOP_INSET_SHARE = 0.15;

export type IosClearSwipe = { startX: number; startY: number; endX: number; endY: number };
export type IosCoordinateCover = { covered: string; target?: string; index?: number; clear?: IosClearSwipe };
type IosTap = { x: number; y: number; by?: string } | { covered: string; target: string; scroll: boolean; clear?: IosClearSwipe };

function iosPointCover(nodes: Parsed, i: number, screen?: { width: number; height: number }) {
  const sa = screen ? screen.width * screen.height : Infinity;
  const glass = new Map<number, number>();
  const tb = nodes[i]!.b, mine = new Set(subtree(nodes, i));
  for (let k = i + 1; screen && k < nodes.length; k++) {
    const n = nodes[k]!;
    const g0 = n.cls === "SearchField" && n.b && !mine.has(k) ? searchGlassFrom(n.b[1]!, n.b[3]!, 0, screen.height) : null;
    const inLine = !!tb && !!n.b && (
      (tb[1]! >= n.b[1]! - IOS_TAP_CLEAR && tb[3]! <= n.b[3]! + IOS_TAP_CLEAR)
      || (g0 !== null && (tb[2]! <= n.b[0]! + IOS_TAP_CLEAR || tb[0]! >= n.b[2]! - IOS_TAP_CLEAR)
        && tb[1]! >= g0 && tb[3]! <= screen.height
        && (tb[1]! + tb[3]!) / 2 >= n.b[1]! && (tb[1]! + tb[3]!) / 2 <= n.b[3]!)
    );
    const g = g0 !== null && !inLine ? g0 : null;
    if (g !== null) glass.set(k, tb && underGlass(g, tb[1]!, tb[3]!) ? Math.min(g, tb[1]!) : g);
  }
  const top = (k: number) => { while (nodes[k]!.parent >= 0) k = nodes[k]!.parent; return k; };
  const last = top(nodes.length - 1);
  const frames = new Map<string, number>();
  let layered = false;
  for (let k = 0; k < nodes.length && !layered; k++) {
    const n = nodes[k]!;
    if (!n.b || !IOS_TAKES_TOUCH.test(n.cls)) continue;
    const j = frames.get(n.b.join());
    if (j === undefined) frames.set(n.b.join(), k);
    else if (!subtree(nodes, j).includes(k)) layered = true;
  }
  const isKey = (n: (typeof nodes)[number]) => n.cls === "Key" || n.cls === "Keyboard";
  const container = (n: (typeof nodes)[number]) => n.cls in IOS_ON_TOP && !iosOnTop(n) && !!tb && !!n.b
    && n.b[0]! <= tb[0]! && n.b[1]! <= tb[1]! && n.b[2]! >= tb[2]! && n.b[3]! >= tb[3]!;
  const covers = nodes.flatMap((n, k) => (k > i && !mine.has(k) && n.b && !isKey(n) && IOS_TAKES_TOUCH.test(n.cls) && !/scroll bar/i.test(n.text)
    && area(n.b) < 0.9 * sa && !container(n) && (iosOnTop(n) || glass.has(k) || (!layered && top(k) === last)) ? [k] : []));
  const keys = nodes.flatMap((n, k) => (isKey(n) && n.b && !mine.has(k) ? [k] : []));
  const kb: Rect | null = keys.length && i < keys[0]! ? [0, Math.min(...keys.map((k) => nodes[k]!.b![1]!)), screen?.width ?? Infinity,
    Math.max(screen?.height ?? 0, ...keys.map((k) => nodes[k]!.b![3]!))] : null;
  const tabRegions = new Map<number, Rect[]>();
  for (let k = 0; k < nodes.length; k++) {
    if (nodes[k]!.cls !== "TabBar") continue;
    const members = subtree(nodes, k);
    const regions = members.filter((j) => {
      const n = nodes[j]!, q = n.b;
      return j !== k && q && IOS_TAKES_TOUCH.test(n.cls) && q[2]! > q[0]! && q[3]! > q[1]!
        && q[0]! < (screen?.width ?? Infinity) && q[2]! > 0 && q[1]! < (screen?.height ?? Infinity) && q[3]! > 0;
    }).map((j): Rect => { const q = nodes[j]!.b!; return [q[0]! - IOS_TAP_CLEAR, q[1]! - IOS_TAP_CLEAR, q[2]! + IOS_TAP_CLEAR, q[3]! + IOS_TAP_CLEAR]; });
    if (regions.length) tabRegions.set(k, regions);
  }
  const over = (p: { x: number; y: number }) => (kb && inside(p, kb) ? keys[0]
    : covers.find((k) => glass.has(k) ? p.y >= glass.get(k)! : tabRegions.has(k) ? tabRegions.get(k)!.some((q) => inside(p, q)) : inside(p, nodes[k]!.b!)));
  const name = (k: number) => {
    const n = nodes[k]!;
    if (iosOnTop(n)) return IOS_ON_TOP[n.cls]!;
    if (glass.has(k)) return IOS_BOTTOM_SEARCH_BAR;
    return `${n.text.trim() ? `"${cut(n.text.trim(), 40, "")}"` : n.cls}${n.index !== null ? ` [${n.index}]` : ""}`;
  };
  return { over, name, mine, glass };
}

export function iosCoordinateCover(tree: string, p: { x: number; y: number }, screen?: { width: number; height: number }): IosCoordinateCover | null {
  const { nodes } = parseTree(tree);
  const sa = screen ? screen.width * screen.height : Infinity;
  const isKey = (n: Parsed[number]) => n.cls === "Key" || n.cls === "Keyboard";
  const firstKey = nodes.findIndex((n) => isKey(n) && !!n.b);
  const bottomSearchFields = screen
    ? nodes.flatMap((n, i) => {
        if (n.cls !== "SearchField" || !n.b || area(n.b) >= 0.9 * sa) return [];
        const g = searchGlassFrom(n.b[1]!, n.b[3]!, 0, screen.height);
        return g !== null ? [{ i, n, g }] : [];
      })
    : [];
  const aims = nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.b && inside(p, n.b)
    && IOS_TAKES_TOUCH.test(n.cls) && !/scroll bar/i.test(n.text) && area(n.b) < 0.9 * sa);
  aims.sort((a, b) => area(a.n.b!) - area(b.n.b!) || Number(a.n.index === null) - Number(b.n.index === null));
  let sfAtP: (typeof bottomSearchFields)[number] | undefined;
  for (const sf of bottomSearchFields) if (inside(p, sf.n.b!)) sfAtP = sf;
  const aim =
    (firstKey >= 0 ? aims.find(({ i }) => i >= firstKey) : undefined)
    ?? (sfAtP ? aims.find(({ i }) => i >= sfAtP.i) : undefined)
    ?? aims[0];
  if (!aim) {
    if (!screen || !bottomSearchFields.length) return null;
    const keys = nodes.flatMap((n, k) => (isKey(n) && n.b ? [k] : []));
    const kb: Rect | null = keys.length
      ? [0, Math.min(...keys.map((k) => nodes[k]!.b![1]!)), screen.width, Math.max(screen.height, ...keys.map((k) => nodes[k]!.b![3]!))]
      : null;
    const hitGlass = bottomSearchFields.some((sf) => p.y >= sf.g && !(kb && sf.i < firstKey && inside(p, kb)));
    return hitGlass ? { covered: IOS_BOTTOM_SEARCH_BAR } : null;
  }
  const { over, name, glass } = iosPointCover(nodes, aim.i, screen);
  const k = over(p);
  if (k === undefined) return null;
  const hit = glass.has(k) ? iosTapPointAt(nodes, aim.i, screen) : undefined;
  const clear = hit && "covered" in hit ? hit.clear : undefined;
  for (let a = aim.i; a >= 0; a = nodes[a]!.parent) {
    if ((nodes[a]!.cls === "TabBar" || nodes[a]!.cls === "Toolbar")
      && (subtree(nodes, a).includes(k) || (glass.has(k) && iosOnTop(nodes[a]!)))) return null;
  }
  return {
    covered: name(k),
    target: name(aim.i),
    ...(aim.n.index !== null ? { index: aim.n.index } : {}),
    ...(clear ? { clear } : {}),
  };
}

export function iosTapPoint(tree: string, index: number, screen?: { width: number; height: number }): IosTap | null {
  const { nodes } = parseTree(tree);
  const i = nodes.findIndex((n) => n.index === index && !!n.b);
  return i < 0 ? null : iosTapPointAt(nodes, i, screen);
}

export function iosUnderBottomBar(tree: string, screen: { width: number; height: number }): { lines: Set<number>; clear?: IosClearSwipe & { line: number } } {
  const { nodes } = parseTree(tree);
  const lines = new Set<number>();
  let clear: (IosClearSwipe & { line: number }) | undefined;
  if (!nodes.some((n) => n.cls === "SearchField" && n.b && searchGlassFrom(n.b[1]!, n.b[3]!, 0, screen.height) !== null)) return { lines };
  nodes.forEach((n, i) => {
    if (n.index === null || !n.b) return;
    const hit = iosTapPointAt(nodes, i, screen);
    if (!("covered" in hit) || hit.covered !== IOS_BOTTOM_SEARCH_BAR) return;
    lines.add(n.line);
    if (!clear && hit.clear) clear = { ...hit.clear, line: n.line };
  });
  return { lines, ...(clear ? { clear } : {}) };
}

function iosTapPointAt(nodes: Parsed, i: number, screen?: { width: number; height: number }): IosTap {
  const [left, topY, right, bottom] = nodes[i]!.b!;
  const b = { left: left!, top: topY!, right: right!, bottom: bottom! };
  const c = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
  const { over, name, mine, glass } = iosPointCover(nodes, i, screen);
  const holdsTarget = (q: Rect) => q[0]! <= b.left && q[1]! <= b.top && q[2]! >= b.right && q[3]! >= b.bottom;
  const kids = [...mine].filter((k) => k !== i && nodes[k]!.b && IOS_TAKES_TOUCH.test(nodes[k]!.cls) && !holdsTarget(nodes[k]!.b!));
  const free = (p: { x: number; y: number }) => over(p) === undefined && !kids.some((k) => inside(p, nodes[k]!.b!));
  const centre = over(c) ?? [...glass.keys()].find((k) => b.bottom > glass.get(k)!);
  if (centre === undefined) return c;
  const m = IOS_TAP_CLEAR;
  const r = [Math.max(b.left, 0) + m, Math.max(b.top, 0) + m, Math.min(b.right, screen?.width ?? Infinity) - m,
    Math.min(b.bottom, screen?.height ?? Infinity) - m];
  if (glass.has(centre)) r[3] = Math.min(r[3]!, glass.get(centre)! - m);
  if (r[2]! >= r[0]! && r[3]! >= r[1]!) {
    for (const fy of [0.5, 0.3, 0.7, 0.1, 0.9]) {
      for (const fx of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9]) {
        const p = { x: Math.round((r[0]! + fx * (r[2]! - r[0]!)) * 10) / 10, y: Math.round((r[1]! + fy * (r[3]! - r[1]!)) * 10) / 10 };
        const near = [p, { x: p.x - m, y: p.y }, { x: p.x + m, y: p.y }, { x: p.x, y: p.y - m }, { x: p.x, y: p.y + m }];
        if (near.every(free)) return { ...p, by: name(centre) };
      }
    }
  }
  const t = nodes[i]!;
  const field = nodes[centre]!.b!, glassTop = screen && glass.has(centre) ? searchGlassFrom(field[1]!, field[3]!, 0, screen.height) : null;
  const clear = glassTop !== null && screen ? iosGlassClearSwipe(nodes, b, glassTop, over, screen) : undefined;
  return { covered: name(centre), target: `${t.text.trim() ? `"${cut(t.text.trim(), 40, "")}"` : t.cls}${t.index !== null ? ` [${t.index}]` : ""}`,
    scroll: iosOnTop(nodes[centre]!) || glass.has(centre), ...(clear ? { clear } : {}) };
}

function iosGlassClearSwipe(nodes: Parsed, b: { top: number; bottom: number }, glassTop: number,
  over: (p: { x: number; y: number }) => number | undefined, screen: { width: number; height: number }): IosClearSwipe | undefined {
  const d = Math.ceil(Math.min(b.bottom, b.top + IOS_GLASS_MIN_PART) + SEARCH_GLASS_PAD - glassTop);
  const x = Math.round(screen.width / 2), y = Math.round(Math.min(b.top, glassTop - IOS_GLASS_MIN_PART) - IOS_GLASS_MIN_PART);
  if (d <= 0 || y - d < IOS_TOP_INSET_SHARE * screen.height || over({ x, y }) !== undefined) return undefined;
  if (nodes.some((n) => n.b && IOS_DRAG_HAZARD.test(n.cls) && inside({ x, y }, n.b, IOS_DRAG_MARGIN))) return undefined;
  return { startX: x, startY: y, endX: x, endY: y - d };
}
const LOAD_MORE_EXPLICIT = /^(?:load more|show more|see more|view more|more results|next page|older(?: posts| items)?)\b/i;

export function iosNextPageIn(tree: string, list: { type: string; x: number; y: number; w: number; h: number }, lastRowTop: number, screen: { width: number; height: number }): { x: number; y: number; label: string } | { stop: string } | null {
  const { nodes } = parseTree(tree);
  const near = (a: number, b: number) => Math.abs(a - b) <= 2;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (!n.b || !/^(?:Button|Link)$/.test(n.cls) || !LOAD_MORE_EXPLICIT.test(n.text.trim())) continue;
    let inList = false, inRow = false;
    const mine = new Set<number>();
    for (let a = n.parent; a >= 0; a = nodes[a]!.parent) {
      const q = nodes[a]!;
      mine.add(a);
      if (q.cls === "Cell") inRow = true;
      const isList = q.cls === list.type && !!q.b && near(q.b[0]!, list.x) && near(q.b[1]!, list.y) && near(q.b[2]! - q.b[0]!, list.w) && near(q.b[3]! - q.b[1]!, list.h);
      if (isList) inList = true;
      else if (!inList && /^(?:ScrollView|CollectionView|Table)$/.test(q.cls)) inRow = true;
    }
    if (!inList || inRow || n.b[1]! < lastRowTop - 2) continue;
    const p = { x: Math.round((n.b[0]! + n.b[2]!) / 2), y: Math.round((n.b[1]! + n.b[3]!) / 2) };
    const within = (q: ArrayLike<number>) => p.x >= q[0]! && p.x <= q[2]! && p.y >= q[1]! && p.y <= q[3]!;
    if (!within(n.b) || !within([list.x, list.y, list.x + list.w, list.y + list.h]) || p.x > screen.width || p.y > screen.height || p.x < 0 || p.y < 0) continue;
    const sub = new Set(subtree(nodes, i));
    const over = nodes.findIndex((q, k) => k !== i && !mine.has(k) && !sub.has(k) && !!q.b && within(q.b) && IOS_COVERS.test(q.cls));
    if (over >= 0) {
      const q = nodes[over]!;
      return { stop: `the next-page control (${JSON.stringify(n.text.trim())}) has ${q.text.trim() ? JSON.stringify(cut(q.text.trim(), 40, "")) : q.cls} over its tap point: not tapped` };
    }
    return { ...p, label: n.text.trim() };
  }
  return null;
}
const IOS_COVERS = /^(?:Button|Link|Cell|TextField|SecureTextField|SearchField|TextView|Key|Keyboard|Switch|Toggle|CheckBox|Slider|Stepper|SegmentedControl|Picker|PickerWheel|MenuItem|MenuButton|TabBar|Toolbar|Sheet|Alert|Popover|Menu|Table|CollectionView|WebView)$/;

const CONTROL_LABEL = /(?:Button|ActionMenuItemView|Chip)$/;

const CTL = "\u0001";
const BAR = "\u0002";
const TTL = "\u0003";
const unmark = (t: string) => t.replace(/^\u0002?[\u0001\u0003]?/, "");
const TOP_BAR_RID = /(?:^|[/:_])(?:toolbar|action_bar|app_bar|appbar)$/i;
const TOP_BAR_CLS = /Toolbar$/;
const STATES: Record<string, string> = { Checked: "checked", Unchecked: "not checked", Selected: "selected" };

export function screenTexts(tree: string, markControls = false): string[] {
  const { nodes } = parseTree(tree);
  const skip = new Set<number>(), bar = new Set<number>();
  nodes.forEach((n, i) => {
    if (SYSTEM_RID.test(n.rid)) subtree(nodes, i).forEach((k) => skip.add(k));
    else if (markControls && (TOP_BAR_RID.test(n.rid) || TOP_BAR_CLS.test(n.cls))) subtree(nodes, i).forEach((k) => { if (k !== i) bar.add(k); });
  });
  return nodes.flatMap((n, i) => {
    if (skip.has(i) || !n.text.trim()) return [];
    if (!bar.has(i)) return [(markControls && CONTROL_LABEL.test(n.cls) ? CTL : "") + n.text.trim()];
    if (/TextView$/.test(n.cls)) return [BAR + TTL + n.text.trim()];
    const state = n.flags.split(/\s+/).map((f) => STATES[f]).filter(Boolean);
    const stateful = state.length > 0 || CHECKABLE.test(n.cls);
    return [BAR + (stateful ? "" : CTL) + n.text.trim() + (state.length ? ` (${state.join(", ")})` : "")];
  });
}
const isCtl = (t: string) => t.replace(/^\u0002/, "").startsWith(CTL);

export function controlLabels(tree: string): string[] {
  return screenTexts(tree, true).filter(isCtl).map(unmark).filter((t) => t.trim() !== "");
}

const STATE_KIND: readonly string[] = ["switch", "toggle", "checkbox", "radio", "chip", "button"];
const STATE_WORD = "(?:checked|unchecked|on|off|selected|disabled)";
export function isChipContainer(n: { cls: string; rid: string }): boolean {
  return n.cls.endsWith("Chip") || n.cls.endsWith("ChipGroup")
    || n.rid.split(/[_\-.:/\s]+|(?<=[a-z0-9])(?=[A-Z])/).some((t) => /^chips?$/i.test(t));
}
export const ROW_STATE_FIELD = new RegExp(`^\\[(?:(?:${[...STATE_KIND, "control"].join("|")}): )?${STATE_WORD}(?:, ${STATE_WORD})*\\]$`);
export function withoutRowState(text: string): string {
  const f = text.split(" | ");
  while (f.length && ROW_STATE_FIELD.test(f[f.length - 1]!.trim())) f.pop();
  return f.join(" | ");
}

interface WindowNode { d: number; b: Rect; click: boolean; cls: string; rid: string }

export function overApp(nodes: readonly WindowNode[], a: number): boolean {
  let w = a;
  while (w > 0 && nodes[w]!.d > 0) w--;
  if (nodes[w]!.d === 0 && (nodes[w]!.b[1] > 0 || nodes[w]!.rid === "content")) return true;
  for (let c = a; c > w;) {
    const d = nodes[c]!.d, top = nodes[c]!.b[1];
    let p = c - 1, end = c + 1;
    while (p > w && nodes[p]!.d >= d) p--;
    if (nodes[p]!.d >= d) break;
    while (end < nodes.length && nodes[end]!.d > d) end++;
    const last = end === nodes.length || nodes[end]!.d < d, P = nodes[p]!.b;
    for (let s = p + 1; last && s < c; s++) {
      const n = nodes[s]!;
      if (n.d === d && nodes[s + 1]!.d <= d && n.click && /(?:^|\.)View$/.test(n.cls) && n.b[0] <= P[0] && n.b[2] >= P[2] && n.b[1] <= top) return true;
    }
    c = p;
  }
  return false;
}
export const MENU_ROW = "an item of a menu, sheet or dialog drawn over the app, not a link to a page";

const LOAD_MORE = /^(?:load more|show more|see more|view more|more results|next page|next|older(?: posts| items)?)\b/i;
export const iosLoadMoreRow = (text: string): "explicit" | "loose" | null => LOAD_MORE_EXPLICIT.test(text.trim()) ? "explicit" : LOAD_MORE.test(text.trim()) || /^more\b/i.test(text.trim()) ? "loose" : null;

const isTitle = (t: string) => t.startsWith(BAR + TTL);
export function chromeLabels(items: string[][]): Set<string> {
  if (items.length < 3) return new Set();
  return items.map((t) => new Set(t.filter(isCtl).map(unmark))).reduce((a, b) => new Set([...a].filter((x) => b.has(x))));
}

export function commonTexts(items: string[][]): Set<string> {
  if (items.length < 2) return new Set();
  return items.map((t) => new Set(t.map(unmark))).reduce((a, b) => new Set([...a].filter((x) => b.has(x))));
}

const chromeLike = (t: string) => t.trim().split(/\s+/).length <= 3 && !/\d/.test(t);
const glyphOnly = (t: string) => !!t.trim() && !/[\p{L}\p{N}]/u.test(t);

export function labelScreens(items: string[][]): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of items) for (const l of new Set(t.map(unmark).filter(chromeLike))) m.set(l, (m.get(l) ?? 0) + 1);
  return m;
}

export function addsNothing(texts: string[], rowFields: string[], common: Set<string>, labels = new Map<string, number>(), min = 2): boolean {
  const n = (t: string) => t.replace(/\s+/g, " ").trim().toLowerCase();
  const own = new Set(rowFields.map(n));
  return texts.every((t) => {
    const u = unmark(t);
    return isCtl(t) || t.startsWith(BAR) || own.has(n(u)) || common.has(u) || glyphOnly(u) || (chromeLike(u) && (labels.get(u) ?? 0) >= min);
  });
}

export function barTitles(items: string[][]): Set<string> {
  if (items.length < 2) return new Set();
  return items.map((t) => new Set(t.filter(isTitle).map(unmark))).reduce((a, b) => new Set([...a].filter((x) => b.has(x))));
}

export function itemDetails(texts: string[], chrome: Set<string> = new Set(), titles: Set<string> = new Set()): string {
  const kept = texts.filter((t) => !(isCtl(t) && chrome.has(unmark(t))));
  const last = (t: string) => t.startsWith(BAR) && (!isTitle(t) || titles.has(unmark(t)));
  return [...kept.filter((t) => !last(t)), ...kept.filter(last)].map(unmark).join(" | ");
}

export function mergeTexts(acc: string[], next: string[]): string[] {
  if (!acc.length) return [...next];
  for (let k = Math.min(acc.length, next.length); k > 0; k--) {
    let ok = true;
    for (let j = 0; j < k && ok; j++) ok = acc[acc.length - k + j] === next[j];
    if (ok) return [...acc, ...next.slice(k)];
  }
  const held = new Set(acc);
  return [...acc, ...next.filter((t) => !held.has(t))];
}

function hasWords(text: string, phrase: string): boolean {
  const esc = phrase.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, "iu").test(text);
}

export function hasAnyWords(text: string, names: string | readonly string[]): boolean {
  return (typeof names === "string" ? [names] : names).some((n) => hasWords(text, n));
}
