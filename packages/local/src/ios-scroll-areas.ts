import type { Frame } from "./ios-rows.js";
import type { ScrollWord, SignalRect } from "./scroll-signal.js";

/** Row frames from the complete read; a bounding box by itself is not scroller identity. */
export interface IosScrollTarget extends SignalRect { rows?: readonly Frame[] }
interface IosScrollArea { type: string; rect: SignalRect; key: number; forward?: boolean; backward?: boolean; span?: [number, number] }
export interface IosSpan { top: number; bottom: number; height: number;  owner?: string }
export interface IosScrollAreas { areas: IosScrollArea[]; truncated: boolean; malformed: boolean }

const SAME_PT = 0.15;
const EDGE_PT = 2;
const SCROLLER = /^(?:Table|CollectionView|ScrollView|WebView)$/;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function parseIosScrollAreas(state: Record<string, unknown> | null | undefined): IosScrollAreas | undefined {
  const raw = state?.scroll_areas;
  if (!Array.isArray(raw)) return undefined;
  const areas: IosScrollArea[] = [];
  const keys = new Set<number>();
  let malformed = false;
  for (const e of raw as Array<Record<string, unknown> | null>) {
    const f = e?.frame as Record<string, unknown> | undefined;
    const key = e?.tree_index;
    if (!f || !num(f.x) || !num(f.y) || !num(f.width) || !num(f.height) || f.width <= 0 || f.height <= 0 || typeof e!.type !== "string" || !Number.isInteger(key)) {
      malformed = true;
      continue;
    }
    if (keys.has(key as number)) malformed = true;
    keys.add(key as number);
    const v = e!.visible;
    if (v !== undefined && !(Array.isArray(v) && v.length === 2 && num(v[0]) && num(v[1])
        && v[0] >= -1 && v[0] <= 1 && v[1] >= 0 && v[1] <= 2 && v[1] > v[0])) continue;
    areas.push({
      type: e!.type, rect: { left: f.x, top: f.y, right: f.x + f.width, bottom: f.y + f.height }, key: key as number,
      ...(typeof e!.can_scroll_forward === "boolean" ? { forward: e!.can_scroll_forward } : {}),
      ...(typeof e!.can_scroll_backward === "boolean" ? { backward: e!.can_scroll_backward } : {}),
      ...(v !== undefined ? { span: [v[0], v[1]] as [number, number] } : {}),
    });
  }
  return { areas, truncated: state!.scroll_areas_truncated === true, malformed };
}

type Scroller = { n: number; type: string; rect?: SignalRect; depth: number };
function rowScroller(tree: string, rows: readonly Frame[]): Scroller | undefined {
  const frame = /\{\{\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\}\s*,\s*\{\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\}\}/;
  const wanted = new Set(rows.map((r) => r.join(","))), found = new Set<string>();
  const ancestors: Scroller[] = [];
  let n = 0, owner: Scroller | undefined;
  for (const line of tree.split("\n")) {
    const node = /^( *)([A-Za-z]+)(?:,|$)/.exec(line);
    if (!node) continue;
    const depth = node[1]!.length, type = node[2]!;
    while (ancestors.length && ancestors.at(-1)!.depth >= depth) ancestors.pop();
    const m = frame.exec(line);
    if (!m) {
      if (SCROLLER.test(type)) ancestors.push({ n, type, depth });
      continue;
    }
    n += 1;
    if (type !== "Cell" && !SCROLLER.test(type)) continue;
    const [x, y, w, h] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    if (type !== "Cell") {
      ancestors.push({ n, type, rect: { left: x, top: y, right: x + w, bottom: y + h }, depth });
      continue;
    }
    const k = [x, y, w, h].join(",");
    if (!wanted.has(k)) continue;
    const parent = ancestors.at(-1);
    if (!parent || (owner && owner !== parent)) return undefined;
    owner = parent;
    found.add(k);
  }
  return found.size === wanted.size ? owner : undefined;
}

const holds = (c: SignalRect, l: SignalRect) => {
  const mid = (l.top + l.bottom) / 2;
  return c.left <= l.left + EDGE_PT && c.right >= l.right - EDGE_PT && c.top <= mid && c.bottom >= mid && c.bottom - c.top >= (l.bottom - l.top) / 2;
};
const same = (a: SignalRect, b: SignalRect) =>
  Math.abs(a.left - b.left) <= SAME_PT && Math.abs(a.top - b.top) <= SAME_PT && Math.abs(a.right - b.right) <= SAME_PT && Math.abs(a.bottom - b.bottom) <= SAME_PT;

export function pairedScrollWord(s: IosScrollAreas | undefined, full: string | null | undefined, list: IosScrollTarget): ScrollWord | undefined {
  const e = pairedArea(s, full, list);
  if (!e || (e.forward === undefined && e.backward === undefined)) return undefined;
  return { ...(e.forward !== undefined ? { forward: e.forward } : {}), ...(e.backward !== undefined ? { backward: e.backward } : {}) };
}

const OWNER_PT = 1;
export function sameOwner(a: string, b: string): boolean {
  const pa = a.split("|"), pb = b.split("|");
  if (pa.length !== 3 || pb.length !== 3 || pa[0] !== pb[0] || pa[1] !== pb[1]) return false;
  const fa = pa[2]!.split(",").map(Number), fb = pb[2]!.split(",").map(Number);
  return fa.length === 4 && fb.length === 4 && fa.every((v, i) => Number.isFinite(v) && Number.isFinite(fb[i]!) && Math.abs(v - fb[i]!) <= OWNER_PT);
}

/** the list's visible span at `list`, paired as the word is (undefined: none: no entry, a moving list, an old driver). */
export function pairedScrollSpan(s: IosScrollAreas | undefined, full: string | null | undefined, list: IosScrollTarget): IosSpan | undefined {
  const e = pairedArea(s, full, list);
  return e?.span ? { top: e.span[0], bottom: e.span[1], height: e.rect.bottom - e.rect.top,
    owner: `${e.key}|${e.type}|${e.rect.left},${e.rect.top},${e.rect.right},${e.rect.bottom}` } : undefined;
}

function pairedArea(s: IosScrollAreas | undefined, full: string | null | undefined, list: IosScrollTarget): IosScrollArea | undefined {
  if (!s || s.malformed || !full || !list.rows?.length) return undefined;
  const owner = rowScroller(full, list.rows);
  if (!owner?.rect || !holds(owner.rect, list)) return undefined;
  const e = s.areas.find((a) => a.key === owner.n);
  return e?.type === owner.type && same(e.rect, owner.rect) ? e : undefined;
}
