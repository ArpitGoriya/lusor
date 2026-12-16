import type { StructuredNode } from "@lusor/format";

const TITLES_PER_GROUP = 12;
const TITLE_CHARS = 40;

interface OffscreenRow {
  index: number;
  count: number;
  list: string;
  title: string;
  where: "above" | "below";
}

export interface WebRows {
  onScreen: StructuredNode[];
  lines: string[];
  rows: OffscreenRow[];
}

const PREFIX = "IDs: ";

function validCount(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n > 0 && n < 1_000_000;
}

function validIndex(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0;
}

type Project = (text: string) => string;

function clean(text: string): string {
  const t = text.replace(/\s+/g, " ").replace(/\s*·\s*/g, " - ").trim();
  return t.length > TITLE_CHARS ? `${t.slice(0, TITLE_CHARS - 1)}…` : t;
}

function rowRanges(indexes: readonly number[]): string {
  const sorted = [...new Set(indexes)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j]! + 1) j++;
    out.push(j === i ? `${sorted[i]! + 1}` : `${sorted[i]! + 1}–${sorted[j]! + 1}`);
    i = j + 1;
  }
  return out.join(", ");
}

function plural(n: number): string {
  return n === 1 ? "row" : "rows";
}

function listName(container: StructuredNode | undefined, ordinal: number, project: Project): string {
  const id = container?.resource_id;
  if (typeof id === "string" && id) {
    const shown = project(id);
    return clean(shown.includes("/") ? shown.slice(shown.lastIndexOf("/") + 1) : shown) || `#${ordinal}`;
  }
  return `#${ordinal}`;
}

function titleOf(n: StructuredNode, project: Project): string {
  for (const t of [n.text, n.content_desc]) if (typeof t === "string" && t.trim()) return clean(project(t));
  return "";
}

export function splitWebRows(nodes: readonly StructuredNode[], project: Project = (t) => t): WebRows {
  const onScreen: StructuredNode[] = [];
  const hasRows = nodes.some((n) => n.row !== undefined || n.offscreen === true);
  if (!hasRows) return { onScreen: nodes as StructuredNode[], lines: [], rows: [] };

  const viewportTop = new Map<StructuredNode, number>();
  const ancestors: Array<{ depth: number; node: StructuredNode }> = [];
  for (const n of nodes) {
    if (!Number.isInteger(n.depth) || n.depth < 0) continue;
    while (ancestors.length && ancestors[ancestors.length - 1]!.depth >= n.depth) ancestors.pop();
    ancestors.push({ depth: n.depth, node: n });
    for (let k = ancestors.length - 1; k >= 0; k--) {
      const a = ancestors[k]!.node;
      if (a.offscreen !== true && /WebView/.test(a.class_name ?? "")) { viewportTop.set(n, Math.max(0, a.bounds?.top ?? 0)); break; }
    }
  }
  const byList = new Map<string, { count: unknown; on: Set<number>; off: Map<number, OffscreenRow>; titles: Map<number, string[]> }>();
  const container = new Map<string, StructuredNode>();
  const order: string[] = [];
  for (const n of nodes) container.set(n.stable_id, n);
  for (const n of nodes) {
    const offscreen = n.offscreen === true;
    if (!offscreen) onScreen.push(n);
    const r = n.row;
    if (!r || typeof r.list !== "string" || !validIndex(r.index)) continue;
    let g = byList.get(r.list);
    if (!g) {
      g = { count: r.count, on: new Set(), off: new Map(), titles: new Map() };
      byList.set(r.list, g);
      order.push(r.list);
    }
    if (g.count !== r.count) g.count = undefined;
    const title = titleOf(n, project);
    if (title) {
      const t = g.titles.get(r.index) ?? [];
      if (!t.includes(title)) t.push(title);
      g.titles.set(r.index, t);
    }
    if (offscreen) {
      const bottom = n.bounds?.bottom;
      const where = typeof bottom === "number" && bottom <= (viewportTop.get(n) ?? 0) ? "above" : "below";
      const prev = g.off.get(r.index);
      g.off.set(r.index, { index: r.index, count: validCount(r.count) ? r.count : 0, list: r.list, title: "", where: prev?.where ?? where });
    } else {
      g.on.add(r.index);
    }
  }

  const lines: string[] = [];
  const rows: OffscreenRow[] = [];
  order.forEach((id, i) => {
    const g = byList.get(id)!;
    const count = validCount(g.count) ? g.count : undefined;
    for (const [idx, row] of g.off) {
      if (g.on.has(idx)) { g.off.delete(idx); continue; }
      if (g.on.size) row.where = idx < Math.min(...g.on) ? "above" : "below";
      row.title = (g.titles.get(idx) ?? []).join(" | ");
      rows.push(row);
    }
    if (g.off.size === 0) return;
    const name = listName(container.get(id), i + 1, project);
    const parts: string[] = [`web list ${name} has ${count === undefined ? "an unknown number of" : count} rows`];
    if (g.on.size) parts.push(`on screen: ${plural(g.on.size)} ${rowRanges([...g.on])}`);
    for (const where of ["above", "below"] as const) {
      const offRows = [...g.off.values()].filter((r) => r.where === where).sort((a, b) => a.index - b.index);
      if (!offRows.length) continue;
      const titled = offRows.slice(0, TITLES_PER_GROUP).map((r) => (r.title ? `row ${r.index + 1} ${JSON.stringify(r.title)}` : `row ${r.index + 1}`));
      const extra = offRows.length - titled.length;
      parts.push(`${where} the screen: ${titled.join(", ")}${extra > 0 ? `, +${extra} more (${plural(extra)} ${rowRanges(offRows.slice(TITLES_PER_GROUP).map((r) => r.index))})` : ""}`);
    }
    if (count !== undefined) {
      const listed = g.on.size + g.off.size;
      const missing = count - listed;
      if (missing > 0) parts.push(`${missing} ${plural(missing)} not listed`);
    }
    lines.push(`${PREFIX}${parts.join("; ")}. A row below or above the screen cannot be tapped until it is scrolled into view.`);
  });
  return { onScreen, lines, rows };
}
