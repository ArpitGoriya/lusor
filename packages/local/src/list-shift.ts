// How far a list moved between two screenshots: the list's strip of one frame laid over the other's at every shift, scored by
// normalized cross-correlation on grey pixels, so rows that read alike are still told apart by where they are drawn.
// - The strip skips columns crossed by boxes drawn over the list, which stay put while the rows move.
// - Shifts are scored at quarter size, then the best few at full size; two frames must overlap by MIN_OVERLAP_UNITS.
// - The best shift must score MIN_SCORE with no rival ALIAS_SEP rows away within ALIAS_GAP; else the frames repeat a row
//   apart (`periodic`) and only the gesture's `window` can pick the shift.

import type { JevImage } from "./checker.js";

type Photon = typeof import("@silvia-odwyer/photon-node");
let photonModule: Promise<Photon> | null = null;
const loadPhoton = () => (photonModule ??= import("@silvia-odwyer/photon-node"));

export type Box = readonly [number, number, number, number];
export type YBand = readonly [number, number];
/** Where the list is on the screen, in walk units: its band (top, bottom), the boxes drawn over it, the screen's size, and its row
 *  pitch (absent: unknown, so nothing is periodic). */
export interface ListArea {
  space: { width: number; height: number };
  top: number;
  bottom: number;
  skip: readonly Box[];
  pitch?: number;
  skipA?: readonly YBand[];
  skipB?: readonly YBand[];
}
/** A measured move in walk units (positive: the rows moved up, toward the list's end), its score, the measure's resolution (one
 *  screenshot pixel) and whether the frames repeat a row apart (the window picked the shift). */
interface ListShift { shift: number; score: number; tol: number; periodic: boolean }

export const MIN_OVERLAP_UNITS = 114, STILL_MIN = 0.995;
const MIN_SCORE = 0.93, ALIAS_SEP = 0.6, ALIAS_GAP = 0.03, PERIODIC_MIN = 0.9, PERIODIC_ROWS = 2.25, STILL_EDGE = 1 / 6;
const COARSE = 4, COARSE_KEEP = 0.2, COARSE_PEAKS = 6;
const HALF_AGREE = 2;

interface Grey { w: number; h: number; px: Float32Array }
const greys = new WeakMap<JevImage, Promise<[Grey, Grey] | null>>();

function shrink(g: Grey, f: number): Grey {
  const w = Math.floor(g.w / f), h = Math.floor(g.h / f), px = new Float32Array(w * h);
  for (let y = 0; y < h * f; y++) for (let x = 0; x < w * f; x++) px[Math.floor(y / f) * w + Math.floor(x / f)]! += g.px[y * g.w + x]! / (f * f);
  return { w, h, px };
}

function grey(img: JevImage): Promise<[Grey, Grey] | null> {
  let g = greys.get(img);
  if (!g) {
    g = loadPhoton().then((photon) => {
      let raw: Uint8Array, w: number, h: number;
      try {
        const p = photon.PhotonImage.new_from_byteslice(Buffer.from(img.data, "base64"));
        w = p.get_width(); h = p.get_height(); raw = p.get_raw_pixels();
        p.free();
      } catch { return null; }
      const px = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) px[i] = 0.299 * raw[4 * i]! + 0.587 * raw[4 * i + 1]! + 0.114 * raw[4 * i + 2]!;
      const full = { w, h, px };
      return [full, shrink(full, COARSE)];
    });
    greys.set(img, g);
  }
  return g;
}

type Strip = { y0: number; y1: number; x0: number; x1: number; k: number; skipA?: Uint8Array; skipB?: Uint8Array };
function rowMask(h: number, k: number, bands?: readonly YBand[]): Uint8Array | undefined {
  if (!bands?.length) return undefined;
  const mask = new Uint8Array(h);
  let any = false;
  for (const [top, bottom] of bands) {
    const r0 = Math.max(0, Math.floor(top * k)), r1 = Math.min(h, Math.ceil(bottom * k));
    for (let y = r0; y < r1; y++) { mask[y] = 1; any = true; }
  }
  return any ? mask : undefined;
}
function stripOf(g: Grey, a: ListArea): Strip | null {
  const k = g.h / a.space.height, y0 = Math.max(0, Math.ceil(a.top * k)), y1 = Math.min(g.h, Math.floor(a.bottom * k));
  const free = new Array<boolean>(g.w).fill(true);
  for (const [x, y, w, h] of a.skip) {
    if (y + h <= a.top || y >= a.bottom) continue;
    for (let c = Math.max(0, Math.floor(x * k)); c < Math.min(g.w, Math.ceil((x + w) * k)); c++) free[c] = false;
  }
  let x0 = 0, x1 = 0;
  for (let c = 0, run = 0; c <= g.w; c++) {
    if (c < g.w && free[c]) { run++; continue; }
    if (run > x1 - x0) { x0 = c - run; x1 = c; }
    run = 0;
  }
  if (y1 - y0 <= MIN_OVERLAP_UNITS * k || x1 - x0 < 4) return null;
  const skipA = rowMask(g.h, k, a.skipA), skipB = rowMask(g.h, k, a.skipB);
  return { y0, y1, x0, x1, k, ...(skipA ? { skipA } : {}), ...(skipB ? { skipB } : {}) };
}

function ncc(a: Grey, b: Grey, s: Strip, d: number, minOv: number): number {
  const n = s.y1 - s.y0 - Math.abs(d);
  if (n < minOv) return NaN;
  const ya = s.y0 + Math.max(d, 0), yb = s.y0 + Math.max(-d, 0);
  const ma = s.skipA, mb = s.skipB;
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, used = 0;
  if (!ma && !mb) {
    used = n;
    for (let i = 0; i < n; i++) {
      const oa = (ya + i) * a.w, ob = (yb + i) * b.w;
      for (let x = s.x0; x < s.x1; x++) { const p = a.px[oa + x]!, q = b.px[ob + x]!; sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q; }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const ra = ya + i, rb = yb + i;
      if (ma?.[ra] || mb?.[rb]) continue;
      used++;
      const oa = ra * a.w, ob = rb * b.w;
      for (let x = s.x0; x < s.x1; x++) { const p = a.px[oa + x]!, q = b.px[ob + x]!; sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q; }
    }
    if (used < minOv) return NaN;
  }
  const N = used * (s.x1 - s.x0), va = saa - (sa * sa) / N, vb = sbb - (sb * sb) / N;
  return va > 1e-3 * N && vb > 1e-3 * N ? (sab - (sa * sb) / N) / Math.sqrt(va * vb) : NaN;
}

function peaks(a: [Grey, Grey], b: [Grey, Grey], area: ListArea, lo: number, hi: number, minUnits: number): Array<[number, number]> | null {
  const s1 = stripOf(b[0], area), s4 = stripOf(b[1], area);
  if (!s1 || !s4) return null;
  const min4 = Math.ceil(minUnits * s4.k), min1 = Math.ceil(minUnits * s1.k), c: Array<[number, number]> = [];
  for (let d = Math.ceil(lo / COARSE); d <= Math.floor(hi / COARSE); d++) { const v = ncc(a[1], b[1], s4, d, min4); if (Number.isFinite(v)) c.push([d, v]); }
  const top = Math.max(...c.map(([, v]) => v));
  const local = c.filter(([, v], i) => v >= top - COARSE_KEEP && v >= (c[i - 1]?.[1] ?? -1) && v >= (c[i + 1]?.[1] ?? -1)).sort((p, q) => q[1] - p[1]).slice(0, COARSE_PEAKS);
  const near = (d: number, r: number) => {
    let best: [number, number] | null = null;
    for (let e = Math.max(lo, Math.round(d) - r); e <= Math.min(hi, Math.round(d) + r); e++) {
      const v = ncc(a[0], b[0], s1, e, min1);
      if (Number.isFinite(v) && (!best || v > best[1])) best = [e, v];
    }
    return best ? [best] : [];
  };
  const at = local.flatMap(([d]) => near(COARSE * d, COARSE + 2)), best = at.reduce<[number, number] | null>((m, x) => (!m || x[1] > m[1] ? x : m), null);
  const p = (area.pitch ?? 0) * s1.k;
  if (best && p > 2 * COARSE) for (let j = Math.ceil((lo - best[0]) / p); j <= Math.floor((hi - best[0]) / p); j++) if (j) at.push(...near(best[0] + j * p, 3));
  return at;
}

function periodicIn(g: [Grey, Grey], area: ListArea): boolean {
  if (!area.pitch) return false;
  const low = { space: area.space, top: Math.max(area.top, area.bottom - PERIODIC_ROWS * area.pitch), bottom: area.bottom, skip: area.skip };
  const p = peaks(g, g, low, Math.floor(0.8 * area.pitch * (g[0].h / area.space.height)), Math.ceil(1.25 * area.pitch * (g[0].h / area.space.height)), 8 / (g[1].h / area.space.height));
  return !!p && p.some(([, v]) => v >= PERIODIC_MIN);
}

/** Whether the list did not move: no shift past the measure's resolution and the frames all but equal (STILL_MIN). Where the
 *  frames repeat, a move of whole rows looks the same: still only when the gesture (`narrow`) could not have moved the list a
 *  row, else null (not told). */
export const listStill = (s: ListShift, narrow: boolean): boolean | null =>
  Math.abs(s.shift) > s.tol || s.score < STILL_MIN ? false : !s.periodic || narrow ? true : null;

/** Whether the frame's bottom PERIODIC_ROWS rows match themselves one row further on, so only a move shorter than a row can be measured. */
export async function listPeriodic(img: JevImage, area: ListArea): Promise<boolean> {
  const g = await grey(img);
  return !!g && periodicIn(g, area);
}

type Pick = [number, number] | "alias" | null;
function measureIn(ga: [Grey, Grey], gb: [Grey, Grey], area: ListArea, window?: readonly [number, number]): { got: Pick; periodic: boolean } {
  const k = gb[0].h / area.space.height, span = Math.floor((area.bottom - area.top) * k);
  const p = peaks(ga, gb, area, -span, span, MIN_OVERLAP_UNITS);
  if (!p) return { got: null, periodic: false };
  const sep = ALIAS_SEP * (area.pitch ?? MIN_OVERLAP_UNITS) * k;
  const pick = (cs: Array<[number, number]>): Pick => {
    const best = cs.reduce<[number, number] | null>((m, c) => (!m || c[1] > m[1] ? c : m), null);
    if (!best || best[1] < MIN_SCORE) return null;
    return cs.some(([d, v]) => Math.abs(d - best[0]) >= sep && v >= best[1] - ALIAS_GAP) ? "alias" : best;
  };
  let got = pick(p);
  const pa = periodicIn(ga, area), pb = periodicIn(gb, area), periodic = got === "alias" || pa || pb;
  const lo = window && Math.floor(window[0] * k) - 1, hi = window && Math.ceil(window[1] * k) + 1;
  const narrow = !!window && window[1] - window[0] <= (area.pitch ?? 0);
  if (periodic) {
    const w = window && (narrow || !(pa && pb)) ? peaks(ga, gb, area, lo!, hi!, MIN_OVERLAP_UNITS) : null;
    got = w ? pick(w) : "alias";
  }
  if (got && got !== "alias" && window && (got[0] < lo! || got[0] > hi!)) got = null;
  return { got, periodic };
}

function trimStill(a: Grey, b: Grey, area: ListArea): ListArea {
  if (area.skipA?.length || area.skipB?.length) return area;
  const k = a.h / area.space.height, y0 = Math.max(0, Math.ceil(area.top * k)), y1 = Math.min(a.h, Math.floor(area.bottom * k)), cap = Math.floor(STILL_EDGE * (y1 - y0));
  const same = (y: number) => { for (let x = 0, o = y * a.w; x < a.w; x++) if (Math.abs(a.px[o + x]! - b.px[o + x]!) >= STATIC_EQ) return false; return true; };
  const run = (from: number, step: number) => { let n = 0; while (n < cap && same(from + step * n)) n++; return n < cap ? n : 0; };
  const top = run(y0, 1), bottom = run(y1 - 1, -1);
  return top || bottom ? { ...area, top: (y0 + top) / k, bottom: (y1 - bottom) / k } : area;
}

/** How far the list moved from screenshot `a` to screenshot `b` (both of `area`), or null where it cannot be told. `window`:
 *  the moves the gesture can have made, in units, which pick among shifts the pictures alone cannot tell apart. Each half of
 *  the strip must tell the same move. Where the whole strip tells one move but a half's rows repeat (a column of chevrons),
 *  that half tells it by its best match within half a row of the strip's move. */
export async function listShift(a: JevImage, b: JevImage, area: ListArea, window?: readonly [number, number]): Promise<ListShift | null> {
  const [ga, gb] = await Promise.all([grey(a), grey(b)]);
  if (!ga || !gb || ga[0].w !== gb[0].w || ga[0].h !== gb[0].h) return null;
  const k = gb[0].h / area.space.height;
  if (a.data === b.data) {
    const rep = periodicIn(ga, area) && !(window && window[1] - window[0] <= (area.pitch ?? 0));
    return rep || (window && (window[0] > 0 || window[1] < 0)) ? null : { shift: 0, score: 1, tol: 1 / k, periodic: false };
  }
  const strip = trimStill(ga[0], gb[0], area), { got, periodic } = measureIn(ga, gb, strip, window);
  if (!got || got === "alias") return null;
  const w = strip.space.width, h = strip.bottom - strip.top;
  for (const cover of [[0, strip.top, w / 2, h], [w / 2, strip.top, w / 2, h]] as const) {
    const side = { ...strip, skip: [...strip.skip, cover] };
    let half = measureIn(ga, gb, side, window).got;
    if (half === "alias" && !periodic && strip.pitch) {
      const at = got[0] / k, reach = strip.pitch / 2 - 2 / k;
      half = measureIn(ga, gb, side, [at - reach, at + reach]).got ?? "alias";
    }
    if (half === "alias" || (half && Math.abs(half[0] - got[0]) > HALF_AGREE)) return null;
  }
  return { shift: got[0] / k, score: got[1], tol: 1 / k, periodic };
}

const STATIC_BLOCK = 16, STATIC_SHARE = 0.15, STATIC_MOVED = 30;
const STATIC_EQ = 6;
const ANIM_BLOCK = 16, ANIM_DIFF = 12, ANIM_SHARE = 0.02;
const BAND_MIN_PX = 8;

/** Detects horizontal animated bands (e.g. auto-playing video) inside `area` between two frames of a still list,
 *  returning walk-unit `[top, bottom]` bands only when the remaining unmasked strip proves static textured content at shift 0
 *  and the changed band itself is not a vertically scrolling list. */
export async function detectAnimatedBands(a: JevImage, b: JevImage, area: ListArea): Promise<YBand[] | null> {
  if (a.data === b.data) return null;
  const [ga, gb] = await Promise.all([grey(a), grey(b)]);
  if (!ga || !gb || ga[0].w !== gb[0].w || ga[0].h !== gb[0].h) return null;
  const A = ga[0], B = gb[0];
  const base: ListArea = { space: area.space, top: area.top, bottom: area.bottom, skip: area.skip, ...(area.pitch !== undefined ? { pitch: area.pitch } : {}) };
  const s = stripOf(A, base);
  if (!s) return null;
  const numBlocks = Math.ceil((s.y1 - s.y0) / ANIM_BLOCK);
  const runs: Array<[number, number]> = [];
  for (let i = 0; i < numBlocks; i++) {
    const by0 = s.y0 + i * ANIM_BLOCK, by1 = Math.min(by0 + ANIM_BLOCK, s.y1);
    const total = (by1 - by0) * (s.x1 - s.x0);
    let changed = 0;
    for (let y = by0; y < by1; y++) {
      const o = y * A.w;
      for (let x = s.x0; x < s.x1; x++) if (Math.abs(A.px[o + x]! - B.px[o + x]!) >= ANIM_DIFF) changed++;
    }
    if (changed <= ANIM_SHARE * total) continue;
    const prev = runs[runs.length - 1];
    if (prev && i <= prev[1] + 2) prev[1] = i;
    else runs.push([i, i]);
  }
  if (!runs.length) return null;
  const padded: Array<[number, number]> = [];
  for (const [b0, b1] of runs) {
    const y0 = Math.max(s.y0, s.y0 + (b0 - 1) * ANIM_BLOCK);
    const y1 = Math.min(s.y1, s.y0 + (b1 + 2) * ANIM_BLOCK);
    const prev = padded[padded.length - 1];
    if (prev && y0 <= prev[1]) prev[1] = Math.max(prev[1], y1);
    else padded.push([y0, y1]);
  }
  const bands: YBand[] = padded.map(([y0, y1]) => [y0 / s.k, y1 / s.k] as const);
  const p = base.pitch ?? MIN_OVERLAP_UNITS;
  const still = await listShift(a, b, { ...base, skipA: bands, skipB: bands }, [-p / 2, p / 2]);
  if (!still || listStill(still, true) !== true) return null;
  for (const [bt, bb] of bands) {
    if (bb - bt <= MIN_OVERLAP_UNITS) continue;
    const sc = await listShift(a, b, { ...base, top: bt, bottom: bb });
    if (sc && Math.abs(sc.shift) > sc.tol) return null;
  }
  if (bands.length > 1) {
    const uTop = bands[0]![0], uBot = bands[bands.length - 1]![1];
    if (uBot - uTop > MIN_OVERLAP_UNITS) {
      const sc = await listShift(a, b, { ...base, top: uTop, bottom: uBot });
      if (sc && Math.abs(sc.shift) > sc.tol) return null;
    }
  }
  return bands;
}

/**
 * Whether frame `b` shows what frame `a` does in the band `top..bottom` (units of `space`): the two equal to the byte, or of one
 * size with every grey pixel of the band (left of `trimRightPt` units at the screen's right edge when positive, full width by
 * default) within STATIC_EQ (the stream's coding noise), on a band at least BAND_MIN_PX pixel rows tall. A list moved by whole
 * rows of identical rows draws the same band, so this cannot see that move.
 */
export async function bandSame(a: JevImage, b: JevImage, space: { width: number; height: number }, top: number, bottom: number, trimRightPt = 0): Promise<boolean> {
  if (a.data === b.data) return true;
  const [ga, gb] = await Promise.all([grey(a), grey(b)]);
  if (!ga || !gb || ga[0].w !== gb[0].w || ga[0].h !== gb[0].h) return false;
  const A = ga[0], B = gb[0], k = A.h / space.height, y0 = Math.max(0, Math.floor(top * k)), y1 = Math.min(A.h, Math.ceil(bottom * k));
  const x1 = trimRightPt > 0 ? A.w - Math.ceil(trimRightPt * (A.w / space.width)) : A.w;
  if (y1 - y0 < BAND_MIN_PX || !(x1 > 0)) return false;
  for (let y = y0; y < y1; y++) {
    const row = y * A.w;
    for (let x = 0; x < x1; x++) if (Math.abs(A.px[row + x]! - B.px[row + x]!) >= STATIC_EQ) return false;
  }
  return true;
}
const BLUR_BOX = 5, BLUR_NOISE = 40;
/** iOS draws its scroll indicator in this strip at the screen's right edge and fades it out after a move. */
export const INDICATOR_PT = 10;
const blurs = new WeakMap<JevImage, Promise<Grey | null>>();

function blurred(img: JevImage): Promise<Grey | null> {
  let s = blurs.get(img);
  if (!s) {
    s = grey(img).then((g) => {
      if (!g) return null;
      const { w, h, px } = g[0], r = BLUR_BOX >> 1, row = new Float32Array(w * h), out = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let t = 0, n = 0;
        for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++, n++) t += px[y * w + i]!;
        row[y * w + x] = t / n;
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let t = 0, n = 0;
        for (let i = Math.max(0, y - r); i <= Math.min(h - 1, y + r); i++, n++) t += row[i * w + x]!;
        out[y * w + x] = t / n;
      }
      return { w, h, px: out };
    });
    blurs.set(img, s);
  }
  return s;
}

function blurredSame(A: Grey, B: Grey, y0: number, y1: number, d: number, x1: number): boolean {
  if (y0 - d < 0 || y1 - d > B.h) return false;
  for (let y = y0; y < y1; y++) {
    const oa = y * A.w, ob = (y - d) * A.w;
    for (let x = 0; x < x1; x++) if (Math.abs(A.px[oa + x]! - B.px[ob + x]!) >= BLUR_NOISE) return false;
  }
  return true;
}

/**
 * Whether frame `b` shows frame `a`'s band `top..bottom` (units of `space`) moved by `shift` units (listShift's sign: positive, the
 * rows moved up), as two stream frames of it do: the two equal to the byte with no shift, or on the grey pictures averaged over
 * BLUR_BOX pixels, every pixel left of the scroll indicator's strip within BLUR_NOISE of the one `shift` higher on `b`, at one of
 * the three whole pixel shifts nearest it (a move is rarely a whole pixel). The band, cut to the frame, spans at least BAND_MIN_PX
 * pixel rows and lies on `b` at that shift. A band drawn within that noise of the other (a list moved by whole rows of identical
 * rows) cannot be told from it.
 */
export async function bandAt(a: JevImage, b: JevImage, space: { width: number; height: number }, top: number, bottom: number, shift = 0): Promise<boolean> {
  if (!shift && a.data === b.data) return true;
  const [A, B] = await Promise.all([blurred(a), blurred(b)]);
  if (!A || !B || A.w !== B.w || A.h !== B.h) return false;
  const k = A.h / space.height, y0 = Math.max(0, Math.floor(top * k)), y1 = Math.min(A.h, Math.ceil(bottom * k)), d = Math.round(shift * k);
  if (y1 - y0 < BAND_MIN_PX) return false;
  const x1 = A.w - Math.ceil(INDICATOR_PT * (A.w / space.width));
  return [d, d - 1, d + 1].some((e) => blurredSame(A, B, y0, y1, e, x1));
}

/**
 * Whether frame `b` shows frame `a`'s row `top..bottom` (units of `space`) moved by `shift` units: the row itself (bandAt), and the
 * row's height above it and below it, each where it lies inside `list` (the list's band, top and bottom) on both frames, the same
 * way (one with under BAND_MIN_PX pixel rows inside is left out). So a look-alike swapped in at the row's new place, or a control
 * that stays put over it, draws other pixels there.
 */
export async function rowMoved(a: JevImage, b: JevImage, space: { width: number; height: number }, top: number, bottom: number, list: readonly [number, number], shift: number): Promise<boolean> {
  const A = await blurred(a);
  if (!A || !(await bandAt(a, b, space, top, bottom, shift))) return false;
  const h = bottom - top, lo = Math.max(list[0], list[0] + shift), hi = Math.min(list[1], list[1] + shift), k = A.h / space.height;
  for (const [t, u] of [[Math.max(lo, top - h), top], [bottom, Math.min(hi, bottom + h)]] as const) {
    if (Math.ceil(u * k) - Math.floor(t * k) >= BAND_MIN_PX && !(await bandAt(a, b, space, t, u, shift))) return false;
  }
  return true;
}
export async function staticBox(a: JevImage, b: JevImage, area: ListArea, shift: number): Promise<Box | null> {
  const [ga, gb] = await Promise.all([grey(a), grey(b)]);
  if (!ga || !gb || ga[0].w !== gb[0].w || ga[0].h !== gb[0].h) return null;
  const A = ga[0], B = gb[0], k = A.h / area.space.height, d = Math.round(shift * k), n = STATIC_BLOCK;
  const y0 = Math.max(0, Math.ceil(area.top * k)), y1 = Math.min(A.h, Math.floor(area.bottom * k));
  if (Math.abs(d) < n || y1 - y0 < 2 * n) return null;
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity, hits = 0, blocks = 0;
  for (let by = y0; by + n <= y1; by += n) for (let bx = 0; bx + n <= A.w; bx += n) {
    blocks++;
    let s = 0;
    for (let y = by; y < by + n; y++) {
      const ym = y - d, yp = y + d, took = yp >= y0 && yp < y1;
      if (ym < y0 || ym >= y1) continue;
      for (let x = bx; x < bx + n; x++) {
        const p = A.px[y * A.w + x]!, q = B.px[y * A.w + x]!;
        if (Math.abs(p - q) < STATIC_EQ && Math.abs(p - B.px[ym * A.w + x]!) > STATIC_MOVED && (!took || Math.abs(q - A.px[yp * A.w + x]!) > STATIC_MOVED)) s++;
      }
    }
    if (s <= STATIC_SHARE * n * n) continue;
    hits++;
    bx0 = Math.min(bx0, bx); by0 = Math.min(by0, by); bx1 = Math.max(bx1, bx + n); by1 = Math.max(by1, by + n);
  }
  if (!hits || hits > blocks / 4) return null;
  const x0 = Math.max(0, bx0 - n), yy0 = Math.max(0, by0 - n), x1 = Math.min(A.w, bx1 + n), yy1 = Math.min(A.h, by1 + n);
  return [x0 / k, yy0 / k, (x1 - x0) / k, (yy1 - yy0) / k];
}
