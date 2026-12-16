import { createHash } from "node:crypto";
import type { ContextEvent } from "@earendil-works/pi-coding-agent";

const TREE_ROW_CAP = 40;
const TREE_TITLE_CHARS = 32;
const P = "IDs: ";

interface DetailNode {
  kind: "detail";
  note: string;
  relation: string;
  carried: boolean;
}

export interface ItemNode {
  kind: "item";
  id: string;
  title: string;
  state: "shown" | "deleted" | "no_row";
  unread?: boolean;
  children: DetailNode[];
}

export interface ListNode {
  kind: "list";
  key: string;
  name: string;
  end: boolean;
  endEarlier?: boolean;
  children: ItemNode[];
  counted?: { n: number; byTitle: ReadonlyMap<string, number> };
  view?: string;
}

export interface ScreenNode {
  kind: "screen";
  id: string;
  children: ListNode[];
}

export function rowTitle(sig: string): string {
  const parts = sig.split(" | ");
  return parts.length > 1 && /photo|image/.test(parts[0]!) ? parts[1]! : parts[0]!;
}

const treeKeyId = (key: string): string => `k${createHash("sha1").update(key).digest("hex").slice(0, 5)}`;

const cutTitle = (t: string) => (t.length > TREE_TITLE_CHARS ? `${t.slice(0, TREE_TITLE_CHARS)}…` : t);

interface TitleCount { title: string; seen: number; opened: number;  unread: number; deleted: number }

const unreadNote = (k: number): string => (k ? ` (${k} details not read)` : "");
const isUnread = (i: ListNode["children"][number]): boolean => !i.children.length && Boolean(i.unread);

function titleCounts(list: ListNode): TitleCount[] {
  const by = new Map<string, TitleCount>();
  for (const it of list.children) {
    const c = by.get(it.title) ?? { title: it.title, seen: 0, opened: 0, unread: 0, deleted: 0 };
    by.set(it.title, c);
    if (it.state !== "no_row") c.seen++;
    if (it.children.length || it.unread) c.opened++;
    if (isUnread(it)) c.unread++;
    if (it.state === "deleted") c.deleted++;
  }
  return [...by.values()];
}

const titleFigure = (list: ListNode, c: TitleCount): string => {
  const rows = list.counted?.byTitle.get(c.title);
  return rows !== undefined ? `${rows} counted` : `${c.seen} IDs`;
};

export const viewLabel = (view?: string): string =>
  view ? `; a filtered view (${view}): its rows may be rows already listed under other IDs, not more items` : "";

function header(list: ListNode): string {
  const seen = list.children.filter((i) => i.state !== "no_row").length;
  const opened = list.children.filter((i) => i.children.length || i.unread).length;
  const unread = list.children.filter(isUnread).length;
  const deleted = list.children.filter((i) => i.state === "deleted").length;
  const earlier = list.children.filter((i) => i.state === "no_row").length;
  const rows = list.counted ? `${list.counted.n} rows counted` : `${seen} row IDs assigned`;
  return `${rows}, ${opened} opened${unreadNote(unread)}${earlier && !list.counted ? ` (${earlier} of them before the IDs were reassigned)` : ""}, ${deleted} deleted, ${endOf(list)}`;
}

const endOf = (list: ListNode): string =>
  `end of list: ${list.end ? "reached" : list.endEarlier ? "not reached since the IDs were reassigned (it was reached before them; page again to rebuild the row IDs)" : "not reached"}${viewLabel(list.view)}`;

export function renderListTree(list: ListNode, onScreen: ReadonlySet<string> = new Set()): string[] {
  const out = [`${P}tree ${treeKeyId(list.key)} of list ${list.name}: ${header(list)} (at most ${TREE_ROW_CAP} rows listed)`];
  const visible = list.children.filter((i) => i.state === "shown" && onScreen.has(i.id) && !i.children[0]?.carried && !i.unread);
  const first = visible[0];
  let listed = 0, more = 0;
  for (const it of list.children) {
    if (it === first) {
      const at = list.children.indexOf(it);
      const run = visible.every((v, k) => list.children[at + k] === v && Number(v.id.slice(1)) === Number(it.id.slice(1)) + k);
      const names = run && visible.length > 2 ? `${it.id}–${visible[visible.length - 1]!.id}` : visible.map((v) => v.id).join(", ");
      out.push(`${P}- ${names}: on the screen above`);
      continue;
    }
    if (visible.includes(it)) continue;
    if (listed >= TREE_ROW_CAP) { more++; continue; }
    listed++;
    const d = it.children[0];
    const where = it.state === "deleted" ? ": deleted" : it.state === "no_row" ? ": no row since the IDs were reassigned" : d ? "" : it.unread ? ": opened, details not read yet" : ": not opened";
    out.push(`${P}- ${it.id} ${cutTitle(it.title)}${where}`);
    if (d && it.state !== "deleted") {
      out.push(`${P}  - opened${d.carried ? " (then a scroll carried the ID)" : ""}: ${d.note}${d.carried ? "" : d.relation}`);
    }
  }
  if (more > 0) out.push(`${P}+${more} more rows not listed`);
  for (const c of list.view ? [] : titleCounts(list)) {
    if (list.children.filter((i) => i.title === c.title).length < 2) continue;
    out.push(`${P}"${cutTitle(c.title)}" ${titleFigure(list, c)} / ${c.opened} opened${unreadNote(c.unread)}${c.deleted ? ` / ${c.deleted} deleted` : ""}`);
  }
  return out;
}


type AgentMessage = ContextEvent["messages"][number];
const TREE_ELIDE_KEEP = 2;
const TREE_ELIDE_BLOCK = 8;

const HEADER = /^IDs: tree (k[0-9a-f]{5}) of list (.*?): /;
const BODY = ["IDs: - ", "IDs:   - ", "IDs: +", 'IDs: "'];
interface Segment { start: number; end: number; text: string; json: boolean }

function segmentsOf(raw: string): Segment[] {
  if (/^\s*[{[]/.test(raw)) {
    let json = true;
    try { JSON.parse(raw); } catch { json = false; }
    if (json) {
      const out: Segment[] = [];
      for (let i = raw.indexOf('"'); i >= 0; i = raw.indexOf('"', i + 1)) {
        let j = i + 1;
        while (j < raw.length && raw[j] !== '"') j += raw[j] === "\\" ? 2 : 1;
        const lit = raw.slice(i, j + 1);
        if (lit.includes("IDs: tree k")) {
          const text = JSON.parse(lit) as string;
          if (JSON.stringify(text) === lit) out.push({ start: i, end: j + 1, text, json: true });
        }
        i = j;
      }
      return out;
    }
  }
  return [{ start: 0, end: raw.length, text: raw, json: false }];
}

function blocksIn(text: string): Array<{ start: number; end: number; id: string; name: string }> {
  const out: Array<{ start: number; end: number; id: string; name: string }> = [];
  const lines = text.split("\n");
  let at = 0;
  for (let i = 0; i < lines.length;) {
    const h = HEADER.exec(lines[i]!);
    if (!h) { at += lines[i++]!.length + 1; continue; }
    const start = at;
    let end = at + lines[i]!.length;
    at = end + 1;
    for (i++; i < lines.length && BODY.some((b) => lines[i]!.startsWith(b)); i++) { end = at + lines[i]!.length; at = end + 1; }
    out.push({ start, end, id: h[1]!, name: h[2]! });
  }
  return out;
}

function treeFacts(block: string): { ids: Map<string, string[]>; onScreen: Set<string>; capped: boolean } {
  const ids = new Map<string, string[]>();
  const onScreen = new Set<string>();
  let last: string | null = null;
  let capped = false;
  for (const line of block.split("\n")) {
    const row = /^IDs: - (e\d+) /.exec(line);
    const named = /^IDs: - (e[\d, e–]+): on the screen above$/.exec(line);
    const detail = /^IDs: {3}- opened[^:]*: (.*)$/.exec(line);
    if (/^IDs: \+\d+ more rows not listed$/.test(line)) capped = true;
    if (named) {
      for (const part of named[1]!.split(", ")) {
        const [a, b] = part.split("–").map((e) => Number(e.slice(1)));
        for (let n = a!; n <= (b ?? a!); n++) { ids.set(`e${n}`, []); onScreen.add(`e${n}`); }
      }
      last = null;
    } else if (row) {
      ids.set(row[1]!, []);
      last = row[1]!;
    } else if (detail && last) ids.get(last)!.push(detail[1]!);
  }
  return { ids, onScreen, capped };
}

export function elideListTrees(messages: AgentMessage[], keep = TREE_ELIDE_KEEP, block = TREE_ELIDE_BLOCK): { messages: AgentMessage[]; elided: number; charsSaved: number } {
  let lastAssistant = -1;
  for (let i = messages.length - 1; i >= 0; i--) if ((messages[i] as { role?: string }).role === "assistant") { lastAssistant = i; break; }
  const trees: Array<{ m: number; p: number; s: number; start: number; end: number; id: string; name: string; text: string; seg: string }> = [];
  const segs = new Map<string, Segment[]>();
  messages.forEach((msg, m) => {
    const content = (msg as { role?: string; content?: unknown }).role === "toolResult" ? (msg as { content?: unknown }).content : null;
    if (!Array.isArray(content)) return;
    content.forEach((part: { type?: string; text?: unknown }, p) => {
      if (part?.type !== "text" || typeof part.text !== "string" || !part.text.includes("IDs: tree k")) return;
      const list = segmentsOf(part.text);
      segs.set(`${m}:${p}`, list);
      list.forEach((g, s) => {
        for (const b of blocksIn(g.text)) trees.push({ m, p, s, ...b, text: g.text.slice(b.start, b.end), seg: g.text });
      });
    });
  });
  const latest = new Map(trees.map((t, i) => [t.id, i] as const));
  const facts = new Map<number, ReturnType<typeof treeFacts>>();
  const factsOf = (i: number) => facts.get(i) ?? facts.set(i, treeFacts(trees[i]!.text)).get(i)!;
  const superseded = (i: number) => {
    const j = latest.get(trees[i]!.id)!;
    const now = factsOf(j), was = factsOf(i);
    if (now.capped) return false;
    const rows = trees[j]!.seg.split("\n");
    const kept = (id: string, note: string) => now.ids.get(id)!.includes(note) ||
      (now.onScreen.has(id) && rows.some((l) => new RegExp(` · ${id}(?!\\d)`).test(l) && l.endsWith(` · opened: ${note}`)));
    return [...was.ids].every(([id, notes]) => now.ids.has(id) && notes.every((n) => kept(id, n)));
  };
  const candidates = trees.filter((t, i) => latest.get(t.id)! > i && i < trees.length - keep && t.m <= lastAssistant && superseded(i));
  const target = candidates.slice(0, Math.floor(candidates.length / block) * block);
  if (!target.length) return { messages, elided: 0, charsSaved: 0 };
  let charsSaved = 0;
  const next = messages.slice();
  const byPart = new Map<string, typeof target>();
  for (const t of target) (byPart.get(`${t.m}:${t.p}`) ?? byPart.set(`${t.m}:${t.p}`, []).get(`${t.m}:${t.p}`)!).push(t);
  for (const [key, ts] of byPart) {
    const { m, p } = ts[0]!;
    const msg = next[m] as { content: Array<{ type?: string; text?: string }> };
    const content = msg.content.slice();
    let raw = content[p]!.text!;
    const list = segs.get(key)!;
    for (const s of [...new Set(ts.map((t) => t.s))].sort((a, b) => b - a)) {
      const g = list[s]!;
      let text = g.text;
      for (const t of ts.filter((x) => x.s === s).sort((a, b) => b.start - a.start)) {
        const stub = `${P}tree ${t.id} of list ${t.name}: superseded by a later one`;
        text = text.slice(0, t.start) + stub + text.slice(t.end);
      }
      raw = raw.slice(0, g.start) + (g.json ? JSON.stringify(text) : text) + raw.slice(g.end);
    }
    charsSaved += content[p]!.text!.length - raw.length;
    content[p] = { ...content[p]!, text: raw };
    next[m] = { ...(msg as object), content } as AgentMessage;
  }
  return { messages: next, elided: target.length, charsSaved };
}
