import type { StructuredNode } from "@lusor/format";
import { PAGE_TOL, type PageDir } from "./scroll-planner.js";

export interface SignalRect { left: number; top: number; right: number; bottom: number }
export interface ScrollWord {
  forward?: boolean;
  backward?: boolean;
  itemCount?: number;
  fromIndex?: number;
  toIndex?: number;
}
export interface ListIdentity extends SignalRect { cls: string; rid: string }
export type ScrollResolver = (list: ListIdentity) => ScrollWord | undefined;

export const shortName = (v: string | null | undefined, sep: string): string => (v ?? "").split(sep).pop() ?? "";
const short = shortName;
export const sameRect = (a: SignalRect, b: SignalRect, tol = PAGE_TOL) => Math.abs(a.left - b.left) <= tol && Math.abs(a.top - b.top) <= tol && Math.abs(a.right - b.right) <= tol && Math.abs(a.bottom - b.bottom) <= tol;
const wordOf = (n: StructuredNode): ScrollWord | undefined => {
  const w: ScrollWord = {
    ...(typeof n.can_scroll_forward === "boolean" ? { forward: n.can_scroll_forward } : {}),
    ...(typeof n.can_scroll_backward === "boolean" ? { backward: n.can_scroll_backward } : {}),
  };
  if (w.forward === undefined && w.backward === undefined) return undefined;
  if (Number.isInteger(n.item_count) && n.item_count! > 0) {
    w.itemCount = n.item_count;
    const f = n.from_index, t = n.to_index;
    if (Number.isInteger(f) && Number.isInteger(t) && f! >= 0 && t! >= f! && t! < n.item_count!) { w.fromIndex = f; w.toIndex = t; }
  }
  return w;
};

export function ownWord(nodes: readonly StructuredNode[], list: ListIdentity): ScrollWord | undefined {
  const hits = nodes.filter((n) => n.offscreen !== true && n.bounds && short(n.class_name, ".") === list.cls && short(n.resource_id, "/") === list.rid && sameRect(n.bounds, list));
  return hits.length === 1 ? wordOf(hits[0]!) : undefined;
}

export const resolverOf = (nodes: readonly StructuredNode[]): ScrollResolver => (list) => ownWord(nodes, list);

export function canScroll(word: ScrollWord | undefined, dir: PageDir): boolean | undefined {
  return word ? (dir === "down" ? word.forward : word.backward) : undefined;
}
