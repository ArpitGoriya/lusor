import type { JevImage } from "./checker.js";
import { SEARCH_GLASS_PAD } from "./rows.js";

type ListedKind = "row" | "switch" | "button" | "icon" | "back" | "key" | "text";

/** One element of a screen read from its screenshot, in tap units (iPhone points). */
export interface ListingElement {
  type: ListedKind;
  label: string;
  desc: string;
  value: string;
  on: boolean | null;
  frame: readonly [number, number, number, number];
  lines?: readonly string[];
}

export interface ListingRead {
  text: string;
  frame: readonly [number, number, number, number];
  junk: boolean;
}

export interface ListingView {
  els: readonly ListingElement[];
  reads?: readonly ListingRead[];
  title: string;
  size: { width: number; height: number };
  shot: JevImage;
  statusBarEnd?: number;
  verified?: true;
  still?: true;
  covered?: boolean;
  areaEnd?: number;
  areaStart?: number;
  restTop?: RestTop;
}
export interface RestTop { row: number; words: number }

const BOTTOM_BAR_SHARE = 0.15;
const BAR_BLUR_PT = 34;
const REST_SLACK = 8;
const REST_JITTER = 4;
const EDGE_SLACK = 1;
const KEYBOARD_KEYS = 5;
const COLUMN_SLACK = 8;
const SEARCH_WORD = /(?:\b|(?<=q))search\b|\b(?:dictat\w*|mic(?:rophone)?)\b/i;
const ROW_KINDS: ReadonlySet<ListedKind> = new Set(["row", "switch", "text"]);
const TAB_KINDS: ReadonlySet<ListedKind> = new Set(["text", "icon", "button"]);

type Frame = readonly [number, number, number, number];

export function iconRead(text: string, right: number, mainLeft: number): boolean {
  return (text.length <= 2 || !/^[\p{L}\p{N}]+$/u.test(text)) && text.length <= 4 && right < mainLeft;
}
/** A band without its icon reads (iconRead): a row is named by its title whether or not its separators were seen. */
const withoutIcons = (band: ListingElement[]): ListingElement[] => {
  const main = band.reduce((a, b) => (b.label.trim().length > a.label.trim().length ? b : a));
  return band.filter((e) => e === main || e.type !== "text" || !iconRead(e.label.trim(), e.frame[0] + e.frame[2], main.frame[0]));
};

export type LineKind = "page" | "info" | "header" | "control" | "covered" | "other";
export interface ListingLine { words: string; frame: Frame }
export type LineKinds = (line: ListingLine) => LineKind | undefined;
export const lineKey = (l: ListingLine) => `${l.words}\u001f${l.frame.join(",")}`;

const sameBand = (a: Frame, b: Frame) => {
  const h = Math.min(a[3], b[3]);
  return h > 0 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) >= 0.5 * h;
};
const quoted = (t: string) => t.replace(/'/gu, "\u2019").replace(/\s+/gu, " ").trim();
const at = (f: Frame) => `{{${f[0]}, ${f[1]}}, {${f[2]}, ${f[3]}}}`;
const union = (fs: readonly Frame[]): Frame => {
  const x0 = Math.min(...fs.map((f) => f[0])), y0 = Math.min(...fs.map((f) => f[1]));
  return [x0, y0, Math.max(...fs.map((f) => f[0] + f[2])) - x0, Math.max(...fs.map((f) => f[1] + f[3])) - y0];
};

const lineWords = (b: readonly ListingElement[]) => {
  const e = [...b].sort((x, y) => { const dx = x.frame[0] - y.frame[0]; return Math.abs(dx) <= COLUMN_SLACK ? x.frame[1] - y.frame[1] : dx; })[0]!;
  return quoted(e.lines?.[0] ?? e.label);
};

/** The view's parts as the tree draws them: its bar, its bottom search and tab bar, and the bands of its other elements. */
function layout(view: ListingView, platform: "ios" | "android") {
  const { width: W, height: H } = view.size;
  const title = view.title.trim();
  const els = [...view.els].sort((a, b) => a.frame[1] - b.frame[1] || a.frame[0] - b.frame[0]);
  const back = els.find((e) => e.type === "back" && e.frame[1] < H / 4);
  const heading = title ? els.find((e) => e.type === "text" && e.label.trim() === title && e.frame[1] < H / 4) : undefined;
  const barParts = [back, heading].flatMap((e) => (e ? [e.frame] : []));
  const bar = barParts.length ? union(barParts) : null;
  const barBottom = bar ? bar[1] + bar[3] : 0;
  const centred = platform === "ios" && heading && Math.abs(heading.frame[0] + heading.frame[2] / 2 - W / 2) < 0.12 * W;
  const listTop = centred ? Math.max(barBottom, heading.frame[1] + heading.frame[3] / 2 + BAR_BLUR_PT) : barBottom;

  const bottomBand = H * (1 - BOTTOM_BAR_SHARE);
  const search = els.filter((e) => e.frame[1] >= bottomBand && SEARCH_WORD.test(`${e.label} ${e.desc}`)).at(-1);
  const keys = els.filter((e) => e.type === "key");
  const keyboard = keys.length >= KEYBOARD_KEYS;
  const low = els.filter((e) => e !== search && e.frame[1] >= bottomBand && TAB_KINDS.has(e.type));
  const tabs = low.some((a) => low.some((b) => a !== b && sameBand(a.frame, b.frame))) ? low : [];
  const tabTop = tabs.length ? Math.min(...tabs.map((e) => e.frame[1])) : H;

  const rest = els.filter((e) => e !== back && e !== heading && e !== search && !tabs.includes(e));
  const grouped: ListingElement[][] = [];
  for (const e of rest) {
    if (!ROW_KINDS.has(e.type) || !e.label.trim()) continue;
    const band = grouped.find((b) => b.some((o) => sameBand(o.frame, e.frame)));
    if (band) band.push(e);
    else grouped.push([e]);
  }
  const bands = grouped.map(withoutIcons);
  return { W, H, title, back, heading, bar, listTop, search, keyboard, tabs, tabTop, rest, bands };
}

const bandLine = (b: readonly ListingElement[]): ListingLine => ({ words: lineWords(b), frame: union(b.map((e) => e.frame)) });

/** The lines of the view the checker is asked about (LineKinds), top to bottom: every band but a switch row's. */
export function listingLines(view: ListingView, platform: "ios" | "android" = "ios"): ListingLine[] {
  return layout(view, platform).bands.filter((b) => !b.some((e) => e.type === "switch")).map(bandLine).filter((l) => l.words)
    .sort((a, b) => a.frame[1] - b.frame[1]);
}

export function wordsFrame(view: ListingView, f: Frame, text: string | undefined): Frame | null {
  const inRow = (r: ListingRead) => {
    const cx = r.frame[0] + r.frame[2] / 2, cy = r.frame[1] + r.frame[3] / 2;
    return cx >= f[0] && cx <= f[0] + f[2] && cy >= f[1] && cy <= f[1] + f[3];
  };
  const parts = (view.reads ?? []).filter((r) => !r.junk && r.text.length >= 2 && text?.includes(quoted(r.text)) && inRow(r));
  return parts.length ? union(parts.map((r) => r.frame)) : null;
}

export const LISTING_APP = "screen";
export const UNNAMED = "?";
/** The bands `kinds` calls rows or headers (the rest are loose), and the top of the first. */
function rowsOf(bands: readonly ListingElement[][], kinds: LineKinds) {
  const kindOf = (b: readonly ListingElement[]) => (b.some((e) => e.type === "switch") ? "info" : kinds(bandLine(b)));
  const loose = bands.filter((b) => { const k = kindOf(b); return k !== "page" && k !== "covered" && k !== "info" && k !== "header"; });
  const rowFrames = bands.filter((b) => !loose.includes(b)).map((b) => union(b.map((e) => e.frame))), rowTops = rowFrames.map((f) => f[1]);
  return { kindOf, loose, rowFrames, rowTops, first: Math.min(...rowTops) };
}

function wordsIn(view: ListingView, f: Frame): { top: number; bottom: number; line: number } | null {
  const rs = (view.reads ?? []).filter((r) => !r.junk && r.text.trim().length >= 2 && inFrame(r.frame, f)).sort((a, b) => a.frame[1] - b.frame[1]);
  return rs.length ? { top: rs[0]!.frame[1], bottom: Math.max(...rs.map((r) => r.frame[1] + r.frame[3])), line: rs[0]!.frame[3] } : null;
}
const wordsTop = (view: ListingView, f: Frame) => wordsIn(view, f)?.top ?? f[1];
const inFrame = (r: Frame, f: Frame) => {
  const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
  return cx >= f[0] && cx <= f[0] + f[2] && cy >= f[1] && cy <= f[1] + f[3];
};

export function listRowsTop(view: ListingView, kinds: LineKinds, platform: "ios" | "android" = "ios"): RestTop | null {
  const { rowFrames, first } = rowsOf(layout(view, platform).bands, kinds);
  const f = rowFrames.find((r) => r[1] === first);
  return f ? { row: first, words: wordsTop(view, f) } : null;
}

export function listingTree(view: ListingView, kinds: LineKinds, platform: "ios" | "android" = "ios"): string {
  const { W, H, title, back, heading, bar, listTop, search, keyboard, tabs, tabTop, rest, bands } = layout(view, platform);
  const lines = [`Application, ${at([0, 0, W, H])}, label: '${LISTING_APP}'`, `  Window, ${at([0, 0, W, H])}`];
  if (bar) {
    lines.push(`    NavigationBar, ${at([0, bar[1], W, bar[3]])}${title && heading ? `, identifier: '${quoted(title)}'` : ""}`);
    if (back) lines.push(`      Button, ${at(back.frame)}, identifier: 'BackButton', label: 'Back'`);
  }
  const barBottom = search ? Math.min(tabTop, search.frame[1] - SEARCH_GLASS_PAD) : tabTop;
  const listBottom = platform === "android" && view.areaEnd !== undefined ? Math.min(barBottom, view.areaEnd) : barBottom;
  const lineOf = (band: readonly ListingElement[]) => Math.min(...band.map((e) => e.frame[3] / (e.lines?.length || 1)));
  const cutAtEnd = (band: readonly ListingElement[], f: Frame) => {
    const w = wordsIn(view, f), bottom = f[1] + f[3];
    return w && bottom - w.bottom >= w.line / 2 ? bottom >= listBottom - EDGE_SLACK : bottom + lineOf(band) > listBottom;
  };
  const cutAtStart = (band: readonly ListingElement[], f: Frame) => view.areaStart !== undefined ? f[1] - lineOf(band) < view.areaStart
    : view.restTop !== undefined && wordsTop(view, f) < view.restTop.words - REST_SLACK;
  const { kindOf, loose, rowFrames, rowTops, first } = rowsOf(bands, kinds);
  const controls = loose.filter((b) => kindOf(b) === "control").flat().map((e) => e.frame[1] + e.frame[3]).filter((y) => y <= first);
  const nonListAbove = loose.filter((b) => kindOf(b) === "other").flat().map((e) => e.frame[1] + e.frame[3]).filter((y) => y <= first);
  const wholeTops = bands.filter((b) => !loose.includes(b)).flatMap((b, i) => (cutAtStart(b, rowFrames[i]!) ? [] : [rowFrames[i]![1]]));
  const restAt = view.restTop !== undefined ? Math.min(view.restTop.row - REST_JITTER, ...wholeTops) : first;
  const top = !rowTops.length
    ? listTop
    : Math.max(listTop, ...(platform === "android" ? [view.areaStart ?? restAt, ...nonListAbove] : [...controls, ...nonListAbove]));
  lines.push(`    Table, ${at([0, top, W, Math.max(0, listBottom - top)])}`);
  for (const band of bands) {
    if (loose.includes(band)) continue;
    const row = [...band].sort((a, b) => { const dx = a.frame[0] - b.frame[0]; return Math.abs(dx) <= COLUMN_SLACK ? a.frame[1] - b.frame[1] : dx; });
    const f = union(row.map((e) => e.frame));
    const texts = row.flatMap((e) => [...(e.lines?.length ? e.lines : [e.label]), e.value].map(quoted).filter(Boolean));
    const sw = row.find((e) => e.type === "switch"), kind = kindOf(band);
    const cell = `      Cell, ${at([0, f[1], W, f[3]])}${platform === "android" && (kind === "covered" || cutAtEnd(band, f) || cutAtStart(band, f)) ? ", value: partial" : ""}`;
    if (!sw && (kind === "header" || (kind === "info" && platform === "ios"))) {
      lines.push(cell, `        StaticText, ${at(f)}, label: '${texts[0]}'`);
      continue;
    }
    lines.push(cell);
    const nameAt = f[1] + f[3] > listBottom ? wordsFrame(view, f, texts[0]) : null;
    texts.forEach((t, k) => lines.push(`        StaticText, ${at(k === 0 && nameAt ? nameAt : f)}, label: '${t}'`));
    if (sw) lines.push(`        Switch, ${at(sw.frame)}, label: '${texts[0] ?? ""}', value: ${sw.on ? 1 : 0}`);
    else if (kind !== "info") lines.push(`        Image, ${at([W - 30, f[1], 10, f[3]])}, label: 'chevron.forward'`);
  }
  for (const e of loose.flat()) lines.push(`    StaticText, ${at(e.frame)}, label: '${quoted(e.label)}'`);
  for (const e of rest) {
    if (e.type === "icon" || e.type === "button") lines.push(`    Button, ${at(e.frame)}, label: '${quoted(e.label || e.desc)}'`);
    else if (e.type === "key") lines.push(`    ${keyboard ? "Key" : "Button"}, ${at(e.frame)}, label: '${quoted(e.label)}'`);
  }
  if (search) lines.push(`    SearchField, ${at([0, search.frame[1], W, H - search.frame[1]])}`);
  if (tabs.length) {
    lines.push(`    TabBar, ${at([0, tabTop, W, H - tabTop])}`);
    for (const e of tabs) lines.push(`      Button, ${at(e.frame)}, label: '${quoted(e.label || e.desc)}'`);
  }
  return lines.join("\n");
}
