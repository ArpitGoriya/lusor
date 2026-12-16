import type { JevImage } from "@lusor/local/checker";
import { androidTitleOf, parseTree } from "@lusor/local/element-ids";
import { titleOf } from "@lusor/local/ios-rows";
import { subtree, SYSTEM_RID } from "@lusor/local/rows";
import { IOS_NAV_BAR_BOTTOM } from "@lusor/local/scroll-planner";
import { BACK_ID, isBackButton } from "./extensions/device-tools.js";
import { normalizeName, type ScrapeElement, type ScrapeScreen } from "./scrape.js";

const SWITCH = /Switch|Toggle|CheckBox/;
const BUTTON = /Button$|^Link$/;
const IMAGE = /^(?:Image|ImageView)$/;
const FIELD = /^(?:SearchField|TextField)$|EditText$/;
/** iOS draws a scroller's indicator as an element named for it, never words of the page. */
const SCROLL_BAR = /^(?:vertical|horizontal) scroll bar\b/iu;
/** A tab bar, as each platform's tree names it. */
const TAB_BAR = /^TabBar$|BottomNavigationView|NavigationBarView|TabLayout/;
/** The share of an iOS tab's frame its icon takes, above its label. */
const TAB_ICON_SHARE = 0.55;
const BAR_TITLE_CENTRE_PT = 2;

const SECTION_INDEX = /^section index$/iu;
const INDEX_STRIP_MAX_PT = 20;
const INDEX_MIN_HEIGHT_SHARE = 0.4;

const sectionIndex = (cls: string, label: string, [l, t, r, b]: readonly [number, number, number, number], { width, height }: { width: number; height: number }) =>
  cls === "Slider" && b - t > r - l &&
  (SECTION_INDEX.test(label) || (r >= width - 1 && r - l <= INDEX_STRIP_MAX_PT && b - t >= INDEX_MIN_HEIGHT_SHARE * height));

type ElementType = ScrapeElement["type"];
const typeOf = (cls: string, back: boolean): ElementType =>
  back ? "back" : SWITCH.test(cls) ? "switch" : cls === "Key" ? "key" : cls === "Cell" ? "row" : BUTTON.test(cls) ? "button" : IMAGE.test(cls) ? "icon" : "text";

const oneBand = (a: ScrapeElement["frame"], b: ScrapeElement["frame"]) =>
  Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) >= 0.5 * Math.min(a[3], b[3]);

export function treeScreen(tree: string, read: { app: string; size: { width: number; height: number }; shot?: JevImage; still?: true }): ScrapeScreen {
  const { nodes, ios } = parseTree(tree);
  const { width: W, height: H } = read.size;
  const system = new Set<number>();
  nodes.forEach((n, i) => { if (SYSTEM_RID.test(n.rid)) subtree(nodes, i).forEach((k) => system.add(k)); });
  const words = (i: number) => (ios ? nodes[i]!.label ?? "" : nodes[i]!.text).trim();
  const wordsUnder = (i: number): boolean => nodes[i]!.kids.some((k) => !!words(k) || wordsUnder(k));
  const inTabBar = (i: number): boolean => {
    for (let k = nodes[i]!.parent; k >= 0; k = nodes[k]!.parent) if (TAB_BAR.test(nodes[k]!.cls)) return true;
    return false;
  };
  const inField = (i: number): boolean => {
    for (let k = i; k >= 0; k = nodes[k]!.parent) if (FIELD.test(nodes[k]!.cls)) return true;
    return false;
  };
  const bars = nodes.flatMap((n) => (TAB_BAR.test(n.cls) && n.b ? [n.b] : []));
  const underBar = (i: number) => {
    const [l, t, r, b] = nodes[i]!.b!, x = (l + r) / 2, y = (t + b) / 2;
    return !inTabBar(i) && bars.some(([bl, bt, br, bb]) => x >= bl && x <= br && y >= bt && y <= bb);
  };
  const els: ScrapeElement[] = [];
  nodes.forEach((n, i) => {
    const [l, t, r, b] = n.b ?? [0, 0, 0, 0], label = words(i);
    const cx = (l + r) / 2, cy = (t + b) / 2;
    if (system.has(i) || !(r > l && b > t) || cy <= 0 || cy >= H || cx <= 0 || cx >= W || underBar(i) || (ios && sectionIndex(n.cls, label, [l, t, r, b], read.size))) return;
    const back = n.rid === BACK_ID || (!ios && isBackButton({ desc: label }));
    const type = typeOf(n.cls, back);
    if (type === "icon" && !label && inTabBar(i)) {
      els.push({ label: "", desc: "", value: "", type, frame: [l, t, r - l, b - t], on: null });
      return;
    }
    if (ios && type === "button" && label && inTabBar(i)) {
      const split = t + (b - t) * TAB_ICON_SHARE;
      els.push({ label: "", desc: label, value: "", type: "icon", frame: [l, t, r - l, split - t], on: null },
        { label, desc: "", value: "", type: "text", frame: [l, split, r - l, b - split], on: null });
      return;
    }
    if ((!label && !back) || SCROLL_BAR.test(label)) return;
    if (type !== "switch" && !back && wordsUnder(i)) return;
    const icon = type === "icon" || back;
    els.push({ label: icon ? "" : label, desc: back ? (ios ? "Back" : label) : icon ? label : "", ...(n.rid ? { ident: n.rid } : {}),
      value: type === "switch" ? "" : ios ? n.val ?? "" : "", type, frame: [l, t, r - l, b - t], ...(inField(i) ? { field: true as const } : {}),
      on: type === "switch" ? (ios ? n.val === "1" : /\bChecked\b/.test(n.flags)) : null });
  });
  const said = (e: ScrapeElement) => e.type === "text" &&
    els.some((s) => s.type === "switch" && oneBand(e.frame, s.frame) && normalizeName(e.label) === normalizeName(s.label));
  const kept = els.filter((e) => !said(e));
  const barTitle = () => kept.filter((e) => e.type === "text" && e.frame[1] + e.frame[3] <= IOS_NAV_BAR_BOTTOM &&
    Math.abs(e.frame[0] + e.frame[2] / 2 - W / 2) <= BAR_TITLE_CENTRE_PT).sort((a, b) => a.frame[1] - b.frame[1])[0]?.label;
  const title = (ios ? titleOf(tree, W, H) ?? barTitle() : androidTitleOf(tree)) ?? "";
  return { app: read.app, title, els: kept, reads: kept.flatMap((e) => (e.label ? [{ text: e.label, frame: e.frame, junk: false }] : [])),
    size: read.size, ...(read.shot ? { shot: read.shot } : {}), ...(read.still ? { still: true as const } : {}) };
}
