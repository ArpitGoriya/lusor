import { ROW_STATE_FIELD } from "./rows.js";

const MAP_EVENT_ITEMS_MAX = 600;
export const MAP_EVENT_ITEMS_BYTES = 40 * 1024;
const MAP_EVENT_SHOTS_BYTES = 16 * 1024;
const SHOT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const shotId = (v: unknown): string | undefined => (typeof v === "string" && SHOT_ID.test(v) ? v : undefined);
const TITLE_CHARS = 40;
const NOTE_CHARS = 100;
const REASON_CHARS = 300;

type MapItemOutcome = "opened" | "partial" | "skipped" | "wrong_page" | "stopped";
interface MapEventItem { pos: number; page?: number; title: string; outcome: MapItemOutcome; note?: string; at?: number;
  shot?: string; open_shot?: string; end_shot?: string }
type ShotLinks = Pick<MapEventItem, "shot" | "open_shot" | "end_shot">;

function firstField(text: unknown): string {
  if (typeof text !== "string") return "";
  return text.split(" | ").map((f) => f.trim()).find((f) => f !== "" && !ROW_STATE_FIELD.test(f)) ?? "";
}

export function projectedTitle(text: unknown, project: <T>(value: T) => T): string {
  return typeof text === "string" ? firstField(project(text)) : "";
}

export function bankedOpenedCount(cells: ReadonlyArray<{ row: string; column: string }>, listIdentity: string): number {
  const shape = new RegExp(`^${listIdentity.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}: item \\d+, page \\d+(?: \\(\\d+\\))?$`);
  const rows = new Set<string>();
  for (const c of cells) if (c.column === "item" && shape.test(c.row)) rows.add(c.row);
  return rows.size;
}

function lastOpenedPos(d: Record<string, unknown>, opened: Set<number>): number | null {
  if (Array.isArray(d.visit_order)) for (let i = d.visit_order.length - 1; i >= 0; i--) { const q = d.visit_order[i]; if (typeof q === "number" && opened.has(q)) return q; }
  let last: number | null = null;
  for (const q of opened) last = q;
  return last;
}

export function mapCursorValues(details: unknown, project: <T>(value: T) => T): { aim: number | null; processed: number; last: string | null } | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const d = details as Record<string, unknown>;
  if (d.error || !Array.isArray(d.pages)) return null;
  const text = new Map<number, unknown>();
  for (const g of d.pages as Array<{ items?: unknown }>) {
    if (!g || !Array.isArray(g.items)) continue;
    for (const it of g.items as Array<Record<string, unknown>>) {
      if (!it || typeof it !== "object" || it.header !== undefined || typeof it.details !== "string" || !Number.isInteger(it.pos)) continue;
      text.set(it.pos as number, it.text);
    }
  }
  const pos = lastOpenedPos(d, new Set(text.keys()));
  return { aim: Number.isInteger(d.count) ? (d.count as number) : null, processed: text.size, last: pos === null ? null : projectedTitle(text.get(pos), project) || null };
}

function clipBytes(t: string, n: number): string {
  if (Buffer.byteLength(t, "utf8") <= n) return t;
  let out = "";
  for (const ch of t) { if (Buffer.byteLength(out + ch, "utf8") > n - 3) break; out += ch; }
  return `${out}…`;
}

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export function mapEventDetails(details: unknown, project: <T>(value: T) => T, itemsBudget: number = MAP_EVENT_ITEMS_BYTES): { details: Record<string, unknown> } | undefined {
  if (!details || typeof details !== "object" || Array.isArray(details)) return undefined;
  const d = details as Record<string, unknown>;
  if (d.error || !Array.isArray(d.pages)) return undefined;
  const stoppedAt = Number.isInteger(d.stopped_at) ? (d.stopped_at as number) : null;
  const raw: Array<{ pos: number; page?: number; text: string; outcome: MapItemOutcome; note?: string; at?: number; links: ShotLinks }> = [];
  const itemAt = d.item_at && typeof d.item_at === "object" && !Array.isArray(d.item_at) ? d.item_at as Record<string, unknown> : {};
  const openedPos = new Set<number>();
  for (const g of d.pages as Array<{ page?: unknown; items?: unknown }>) {
    if (!g || !Array.isArray(g.items)) continue;
    for (const it of g.items as Array<Record<string, unknown>>) {
      if (!it || typeof it !== "object" || it.header !== undefined || !Number.isInteger(it.pos)) continue;
      const pos = it.pos as number;
      const outcome: MapItemOutcome | null = typeof it.details === "string"
        ? (it.details_incomplete ? "partial" : "opened")
        : it.wrong_page === true && typeof it.skipped === "string" ? "wrong_page"
        : typeof it.skipped === "string" ? "skipped"
        : pos === stoppedAt ? "stopped" : null;
      if (!outcome) continue;
      if (typeof it.details === "string") openedPos.add(pos);
      raw.push({
        pos,
        ...(Number.isInteger(g.page) ? { page: g.page as number } : {}),
        text: typeof it.text === "string" ? it.text : "",
        outcome,
        ...(outcome === "skipped" || outcome === "wrong_page" ? { note: it.skipped as string } : {}),
        ...(Number.isSafeInteger(itemAt[pos]) && (itemAt[pos] as number) > 0 ? { at: itemAt[pos] as number } : {}),
        links: itemLinks(it),
      });
    }
  }
  const outcomes = { opened: 0, partial: 0, skipped: 0, wrong_page: 0 };
  for (const x of raw) if (x.outcome !== "stopped") outcomes[x.outcome]++;
  const lastPos = lastOpenedPos(d, openedPos);
  const safe = project({ items: raw.slice(0, MAP_EVENT_ITEMS_MAX).map(({ text: _t, links: _l, ...x }) => x), reason: typeof d.reason === "string" ? d.reason : "" });
  const titles = raw.slice(0, MAP_EVENT_ITEMS_MAX).map((x) => clip(projectedTitle(x.text, project), TITLE_CHARS));
  const full = safe.items.map((x, i) => ({
    pos: x.pos, ...(x.page !== undefined ? { page: x.page } : {}), title: titles[i]!, outcome: x.outcome,
    ...(x.note !== undefined ? { note: clip(x.note, NOTE_CHARS) } : {}),
    ...(x.at !== undefined ? { at: x.at } : {}),
  }));
  const lastTitle = lastPos === null ? null : clip(projectedTitle(raw.find((x) => x.pos === lastPos)?.text, project), TITLE_CHARS) || null;
  const size = (list: MapEventItem[]) => 2 + list.reduce((n, x, i) => n + Buffer.byteLength(JSON.stringify(x), "utf8") + (i ? 1 : 0), 0);
  let items: MapEventItem[] = full;
  if (size(items) > itemsBudget) items = full.map(({ note: _n, ...x }) => x);
  for (const cap of [96, 64, 40, 24, 12, 0]) {
    if (size(items) <= itemsBudget) break;
    items = full.map(({ note: _n, ...x }) => ({ ...x, title: clipBytes(x.title, cap) }));
  }
  if (size(items) > itemsBudget) {
    const kept: MapEventItem[] = [];
    let bytes = 2;
    for (const x of items) {
      const sz = Buffer.byteLength(JSON.stringify(x), "utf8") + (kept.length ? 1 : 0);
      if (bytes + sz > itemsBudget) break;
      kept.push(x); bytes += sz;
    }
    items = kept;
  }
  const shots = shotList(d.screenshot_ids, Math.min(MAP_EVENT_SHOTS_BYTES, itemsBudget - size(items)));
  const linked = items.map((x, i) => ({ ...x, ...raw[i]!.links }));
  if (size(linked) + shots.bytes <= itemsBudget) items = linked;
  const omitted = raw.length - items.length;
  const cv = mapCursorValues(d, project);
  return {
    details: {
      ...(stoppedAt !== null ? { stopped_at: stoppedAt, reason: clip(safe.reason, REASON_CHARS) } : {}),
      ...(Number.isInteger(d.count) ? { count: d.count } : {}),
      ...(Number.isInteger(d.levels) ? { levels: d.levels } : {}),
      ...walkTrace(d.walk_trace, project),
      outcomes: outcomes.wrong_page ? outcomes : { opened: outcomes.opened, partial: outcomes.partial, skipped: outcomes.skipped },
      ...(cv ? { cursor: { aim: cv.aim, processed: Number.isInteger(d.opened_total) ? (d.opened_total as number) : cv.processed, last: lastTitle } } : {}),
      ...(shots.ids.length ? { screenshots: shots.ids } : {}),
      ...(shots.omitted ? { screenshots_omitted: shots.omitted } : {}),
      ...(omitted ? { items_omitted: omitted } : {}),
      items,
    },
  };
}

function walkTrace(v: unknown, project: <T>(value: T) => T): { trace?: Record<string, unknown> } {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const t = project(v as { reads?: unknown; swipe?: unknown });
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.round(x * 10) / 10 : undefined);
  const str = (x: unknown, n: number) => (typeof x === "string" ? clip(x, n) : null);
  const reads = (Array.isArray(t.reads) ? t.reads : []).slice(-2).filter((r): r is Record<string, unknown> => !!r && typeof r === "object").map((r) => ({
    where: str(r.where, 60), list: str(r.list, 100), rows: (Array.isArray(r.rows) ? r.rows : []).slice(0, 3).map((x) => str(x, TITLE_CHARS)),
    ...(num(r.at) !== undefined ? { at: num(r.at) } : {}), ...(typeof r.back === "boolean" ? { back: r.back } : {}), ...(typeof r.fwd === "boolean" ? { fwd: r.fwd } : {}) }));
  const sw = t.swipe && typeof t.swipe === "object" ? t.swipe as Record<string, unknown> : null;
  const swipe = sw ? Object.fromEntries(["n", "x", "y", "endX", "endY", "ms"].map((k) => [k, num(sw[k]) ?? null])) : null;
  return { trace: { reads, ...(swipe ? { swipe } : {}) } };
}

function itemLinks(it: Record<string, unknown>): ShotLinks {
  const shot = shotId(it.shot), open = shotId(it.open_shot), end = shotId(it.end_shot);
  return { ...(shot ? { shot } : {}), ...(open ? { open_shot: open } : {}), ...(end && end !== open ? { end_shot: end } : {}) };
}

function shotList(v: unknown, budget: number): { ids: string[]; omitted: number; bytes: number } {
  const all = [...new Set(Array.isArray(v) ? v.map(shotId).filter((x): x is string => x !== undefined) : [])];
  const ids: string[] = [];
  let bytes = 2;
  for (const x of all) {
    const sz = x.length + 2 + (ids.length ? 1 : 0);
    if (bytes + sz > budget) break;
    ids.push(x); bytes += sz;
  }
  return { ids, omitted: all.length - ids.length, bytes: ids.length ? bytes : 0 };
}
