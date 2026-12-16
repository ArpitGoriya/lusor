import type { StructuredNode } from "@lusor/format";
import { parseTree } from "@lusor/local/element-ids";
import { IOS_ROW_CONTROL } from "@lusor/local/ios-rows";


type Node = Pick<StructuredNode, "class_name" | "resource_id" | "text" | "content_desc" | "bounds" | "depth" | "flags">;
type Box = StructuredNode["bounds"];

const area = (b: Box) => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
const contains = (o: Box, i: Box) => o.left <= i.left && o.top <= i.top && o.right >= i.right && o.bottom >= i.bottom;
const same = (a: Box, b: Box) => a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom;
const end = (ns: readonly Node[], k: number) => { let j = k + 1; while (j < ns.length && ns[j]!.depth > ns[k]!.depth) j++; return j; };
function ancestors(ns: readonly Node[], k: number): number[] {
  const out: number[] = [];
  let d = ns[k]!.depth;
  for (let j = k - 1; j >= 0 && d > 0; j--) if (ns[j]!.depth < d) { out.push(j); d = ns[j]!.depth; }
  return out;
}
const words = (n: Node) => [n.text, n.content_desc].map((x) => (x ?? "").trim()).filter(Boolean);
const shortId = (n: Node) => (n.resource_id ? n.resource_id.split("/").pop()! : n.class_name.split(".").pop()!);
const COLLECTION = /(RecyclerView|ListView|GridView)$/;
const isList = (n: Node) => n.flags.scrollable || COLLECTION.test(n.class_name);
const OPENER = /^(?:more|menu|overflow)$/;
const COMPOUND = /(?:CheckBox|Switch|RadioButton|ToggleButton|CompoundButton|CheckedTextView)/;
const toggles = (n: Node) => n.flags.checkable || COMPOUND.test(n.class_name);
const within = (o: Box, i: Box) => contains({ left: o.left - 1, top: o.top - 1, right: o.right + 1, bottom: o.bottom + 1 }, i);
function opensMenu(n: Node): boolean {
  const idWords = (n.resource_id?.split("/").pop() ?? "").replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase().split(/[^a-z]+/);
  const descFirst = (n.content_desc ?? "").trim().toLowerCase().split(/[^a-z]+/)[0] ?? "";
  return idWords.some((w) => OPENER.test(w)) || OPENER.test(descFirst);
}
export type Hide = (n: Node) => boolean;
function texts(ns: readonly Node[], k: number, hide: Hide, skip = -1): string[] {
  const out: string[] = [];
  const skipEnd = skip < 0 ? -1 : end(ns, skip);
  for (let j = k; j < end(ns, k); j++) {
    if (j >= skip && j < skipEnd) continue;
    if (hide(ns[j]!)) { j = end(ns, j) - 1; continue; }
    out.push(...words(ns[j]!));
  }
  return out;
}
function rowsOf(ns: readonly Node[], list: number, depth: number, hide: Hide): Array<{ k: number; sig: string }> {
  const out: Array<{ k: number; sig: string }> = [];
  for (let j = list + 1; j < end(ns, list); j++) if (ns[j]!.depth === depth && ns[j]!.flags.clickable) out.push({ k: j, sig: texts(ns, j, hide).join(" | ") });
  return out;
}

export interface RowWatch {
  name: string;
  control: string;
  sig: string;
  top: number;
  row: Box;
  depth: number;
  list: { id: string | null; cls: string; bounds: Box };
  firstOther: string | null;
  checked: Array<boolean | undefined>;
  hide: Hide;
}

export function rowOfControl(nodes: readonly Node[], target: Box, hide: Hide): RowWatch | null {
  const t = nodes.findIndex((n) => n.flags.clickable && same(n.bounds, target));
  if (t < 0) return null;
  if (opensMenu(nodes[t]!) && !nodes.some((n) => within(target, n.bounds) && toggles(n))) return null;
  const up = ancestors(nodes, t);
  const r = up.find((j) => nodes[j]!.flags.clickable && !isList(nodes[j]!) && contains(nodes[j]!.bounds, target) && area(nodes[j]!.bounds) >= 3 * area(target));
  if (r === undefined) return null;
  const l = up.find((j) => up.indexOf(j) > up.indexOf(r) && isList(nodes[j]!));
  if (l === undefined) return null;
  const R = nodes[r]!;
  if (!COLLECTION.test(nodes[l]!.class_name) && !nodes.slice(l + 1, end(nodes, l)).some((n, i) => l + 1 + i !== r && n.depth === R.depth
    && n.flags.clickable && n.class_name === R.class_name && n.resource_id === R.resource_id)) return null;
  const name = texts(nodes, r, hide, t).join(" | ");
  if (!name) return null;
  const rows = rowsOf(nodes, l, nodes[r]!.depth, hide);
  const sig = texts(nodes, r, hide).join(" | ");
  return {
    name, control: shortId(nodes[t]!), sig, top: nodes[r]!.bounds.top, row: nodes[r]!.bounds, depth: nodes[r]!.depth,
    list: { id: nodes[l]!.resource_id, cls: nodes[l]!.class_name, bounds: nodes[l]!.bounds },
    firstOther: rows.filter((x) => x.sig === sig).length === 1 ? rows.find((x) => x.k !== r)?.sig ?? null : null,
    checked: nodes.slice(r, end(nodes, r)).filter((n) => n.flags.checkable).map((n) => n.flags.checked),
    hide,
  };
}

export function controlTapLine(w: RowWatch): string {
  return `This tapped a control (${w.control}) inside row "${w.name}", not the row itself.`;
}

export function controlRefusal(index: number, w: { control: string; name: string }, rowIndex: number | null): string {
  return `tap_element: not tapped: [${index}] is a control (${w.control}) inside row "${w.name}", not the row itself. ` +
    (rowIndex !== null ? `To open the row, tap its own index [${rowIndex}]; ` : "To open the row, tap the row's text; ") +
    "to change the control, call tap_element again with toggle: true.";
}

const IOS_TEXT_ENTRY = /^(?:TextField|SecureTextField|SearchField|TextView|Key)$/;
export function iosRowOfControl(tree: string, index: number): { control: string; name: string; rowIndex: number | null } | null {
  const { nodes } = parseTree(tree);
  const t = nodes.findIndex((n) => n.index === index && !!n.b);
  if (t < 0 || !IOS_ROW_CONTROL.test(nodes[t]!.cls) || IOS_TEXT_ENTRY.test(nodes[t]!.cls)) return null;
  let r = nodes[t]!.parent;
  while (r >= 0 && nodes[r]!.cls !== "Cell") r = nodes[r]!.parent;
  const tb = nodes[t]!.b!, rb = r >= 0 ? nodes[r]!.b : null;
  const box = (b: readonly number[]) => ({ left: b[0]!, top: b[1]!, right: b[2]!, bottom: b[3]! });
  if (!rb || !contains(box(rb), box(tb)) || area(box(rb)) < 3 * area(box(tb))) return null;
  const sub = (k: number): number[] => [k, ...nodes[k]!.kids.flatMap(sub)];
  const skip = new Set(sub(t));
  const name = [...new Set(sub(r).filter((k) => !skip.has(k) && nodes[k]!.cls !== "SecureTextField")
    .map((k) => nodes[k]!.text.trim()).filter(Boolean))].join(" | ");
  if (!name) return null;
  const c = nodes[t]!;
  return { control: c.rid || (c.label ? `${c.cls} "${c.label}"` : c.cls), name, rowIndex: nodes[r]!.index };
}

export function rowAfterTap(w: RowWatch, after: readonly Node[]): string | undefined {
  if (w.firstOther === null) return undefined;
  const l = after.findIndex((n) => n.resource_id === w.list.id && n.class_name === w.list.cls && same(n.bounds, w.list.bounds));
  if (l < 0) return undefined;
  const rows = rowsOf(after, l, w.depth, w.hide);
  if ((rows.find((x) => x.sig !== w.sig)?.sig ?? null) !== w.firstOther) return undefined;
  const hits = rows.filter((x) => x.sig === w.sig);
  if (!hits.length) return `Row "${w.name}" disappeared from the list after your tap on its control (${w.control}).`;
  if (hits.length > 1) return undefined;
  const k = hits[0]!.k, top = after[k]!.bounds.top;
  if (top !== w.top) return `Row "${w.name}" moved in the list after your tap on its control (${w.control}): top ${w.top} → ${top}.`;
  const now = after.slice(k, end(after, k)).filter((n) => n.flags.checkable).map((n) => n.flags.checked);
  const i = now.length === w.checked.length ? now.findIndex((c, j) => c !== undefined && w.checked[j] !== undefined && c !== w.checked[j]) : -1;
  if (i >= 0) {
    return `Row "${w.name}": ${w.checked[i] ? "checked → unchecked" : "unchecked → checked"} after your tap on its control (${w.control}).`;
  }
  return undefined;
}
