import type { StructuredNode } from "@lusor/format";

type Rect = { left: number; top: number; right: number; bottom: number };

function drawingOrder(n: StructuredNode | undefined): number | undefined {
  const o = n?.drawing_order;
  return typeof o === "number" && Number.isFinite(o) && o > 0 ? o : undefined;
}

export function paintedAbove(a: StructuredNode | undefined, b: StructuredNode | undefined): boolean | undefined {
  const oa = drawingOrder(a);
  const ob = drawingOrder(b);
  return oa === undefined || ob === undefined || oa === ob ? undefined : oa > ob;
}

function treeLinks(nodes: readonly StructuredNode[]): { parent: number[]; last: number[] } {
  const parent: number[] = [];
  const last: number[] = [];
  const stack: number[] = [];
  nodes.forEach((n, k) => {
    while (stack.length && nodes[stack[stack.length - 1]!]!.depth >= n.depth) last[stack.pop()!] = k;
    parent.push(n.depth > 0 && stack.length ? stack[stack.length - 1]! : -1);
    stack.push(k);
  });
  for (const k of stack) last[k] = nodes.length;
  return { parent, last };
}

const HIDDEN_COVER = 0.9;
const HIDDEN_LAYER = 0.25;
const GRID = 20;

function coveredShare(r: Rect, covers: readonly Rect[]): number {
  let inside = 0;
  for (let gx = 0; gx < GRID; gx++) for (let gy = 0; gy < GRID; gy++) {
    const x = r.left + ((gx + 0.5) * (r.right - r.left)) / GRID;
    const y = r.top + ((gy + 0.5) * (r.bottom - r.top)) / GRID;
    if (covers.some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)) inside++;
  }
  return inside / (GRID * GRID);
}

export function paintedUnder(nodes: readonly StructuredNode[], size?: { width: number; height: number }): Set<number> {
  const hidden = new Set<number>();
  if (!nodes.some((n) => drawingOrder(n) !== undefined)) return hidden;
  const clip = (b: Rect): Rect => size
    ? { left: Math.max(0, b.left), top: Math.max(0, b.top), right: Math.min(size.width, b.right), bottom: Math.min(size.height, b.bottom) }
    : b;
  const empty = (b: Rect) => b.right <= b.left || b.bottom <= b.top;
  const overlaps = (b: Rect, c: Rect) => b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top;
  const encloses = (b: Rect, c: Rect) => b.left <= c.left && b.top <= c.top && b.right >= c.right && b.bottom >= c.bottom;
  const hasLabel = (n: StructuredNode) => Boolean(n.text?.trim() || n.content_desc?.trim());
  const drawn = (n: StructuredNode) => Boolean(n.flags?.clickable || n.flags?.long_clickable || n.flags?.scrollable || hasLabel(n));
  const { parent, last } = treeLinks(nodes);
  const shows = (k: number) => {
    const n = nodes[k]!;
    return Boolean(n.flags?.scrollable || hasLabel(n) ||
      ((n.flags?.clickable || n.flags?.long_clickable) && nodes.slice(k + 1, last[k]).some(hasLabel)));
  };
  const area = (b: Rect) => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
  const rootOf = (k: number) => { while (parent[k]! >= 0) k = parent[k]!; return k; };
  const children = new Map<number, number[]>();
  nodes.forEach((_, k) => {
    const p = parent[k]!;
    if (p >= 0) children.set(p, [...(children.get(p) ?? []), k]);
  });
  for (const kids of children.values()) {
    if (kids.length < 2) continue;
    for (const c of kids) {
      if (hidden.has(c) || drawingOrder(nodes[c]) === undefined || !nodes[c]!.bounds) continue;
      const rc = clip(nodes[c]!.bounds);
      if (empty(rc) || area(rc) < HIDDEN_LAYER * area(clip(nodes[rootOf(c)]!.bounds))) continue;
      if (!nodes.slice(c, last[c]).some(drawn)) continue;
      const covers: Rect[] = [];
      for (const s of kids) {
        if (s === c || paintedAbove(nodes[s], nodes[c]) !== true || !nodes[s]!.bounds || !overlaps(clip(nodes[s]!.bounds), rc)) continue;
        for (let k = s; k < last[s]!; k++) {
          const n = nodes[k]!;
          if (!n.bounds || !(n.visibility_pct > 0) || !shows(k)) continue;
          const b = clip(n.bounds);
          if (!empty(b) && overlaps(b, rc) && !encloses(b, rc)) covers.push(b);
        }
      }
      if (!covers.length || coveredShare(rc, covers) < HIDDEN_COVER) continue;
      const gone = new Set<number>();
      for (let k = c; k < last[c]!; k++) {
        const b = nodes[k]!.bounds ? clip(nodes[k]!.bounds) : undefined;
        if (!b || empty(b) || coveredShare(b, covers) >= HIDDEN_COVER) gone.add(k);
      }
      const kept = new Set<number>();
      for (let k = c; k < last[c]!; k++) if (!gone.has(k)) for (let a = k; a >= c && !kept.has(a); a = parent[a]!) kept.add(a);
      for (const k of gone) if (!kept.has(k)) hidden.add(k);
    }
  }
  return hidden;
}
