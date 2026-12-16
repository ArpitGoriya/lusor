import { PAGE_TOL, type PageList } from "./scroll-planner.js";

export interface CountRow { top: number; bottom?: number; sig: string }
export interface RowChain { off: number; rows: CountRow[] }

const words = (s: string) => s.split(" | ");
const sameText = (a: string, b: string) => a === b || words(a).every((x) => words(b).includes(x)) || words(b).every((x) => words(a).includes(x));

export function chainRead(chain: RowChain, list: PageList, move: number, at: { top: boolean; end: boolean }): RowChain | string {
  const off = chain.off + move, tol = 2 * PAGE_TOL;
  const rows = chain.rows.map((r) => ({ ...r }));
  const placed = new Set<CountRow>();
  for (const r of [...list.rows].sort((a, b) => a.top - b.top)) {
    const top = r.top + off, bottom = r.bottom + off;
    const topKnown = at.top || r.top > list.ctop + PAGE_TOL, bottomKnown = at.end || r.bottom < list.cbottom - PAGE_TOL;
    const m = topKnown ? rows.find((x) => Math.abs(x.top - top) <= tol) : rows.filter((x) => x.top < bottom - tol).at(-1);
    if (!m) {
      if (!topKnown) return "a row cut at the top of the window is no row counted";
      const last = rows.at(-1);
      if (last && top <= last.top + tol) return "a row appeared between rows already counted";
      const add: CountRow = { top, ...(bottomKnown ? { bottom } : {}), sig: r.sig };
      rows.push(add);
      placed.add(add);
      continue;
    }
    if (!sameText(m.sig, r.sig)) return "a row changed at its place";
    if (bottomKnown && m.bottom !== undefined && Math.abs(m.bottom - bottom) > tol) return "a row's height changed";
    if (bottomKnown) m.bottom ??= bottom;
    if (r.sig.length > m.sig.length) m.sig = r.sig;
    placed.add(m);
  }
  const lo = list.ctop + off - PAGE_TOL, hi = list.cbottom + off + PAGE_TOL;
  if (rows.some((x) => !placed.has(x) && x.bottom !== undefined && x.top >= lo && x.bottom <= hi)) return "a row disappeared";
  return { off, rows };
}
