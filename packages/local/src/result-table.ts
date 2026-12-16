type Row = Record<string, unknown>;
export type TableKind = "list" | "lookup" | "action";
interface TableColumn { key: string; label: string }
interface ResultTable { kind: TableKind; title?: string; columns: TableColumn[]; rows: Row[] }

const TABLE_KINDS: readonly TableKind[] = ["list", "lookup", "action"];
const STATUS_KEY = "lusor_status";
const NOTE_KEY = "lusor_status_note";
const MAX_LIST_COLUMNS = 7;
const LABEL_MAX = 20;
const NOTE_MAX = 80;
const TITLE_MAX = 60;

const STATUS_COLUMN: TableColumn = { key: STATUS_KEY, label: "Status" };
const LOOKUP_COLUMNS: TableColumn[] = [{ key: "field", label: "Field" }, { key: "value", label: "Value" }, STATUS_COLUMN];
const ACTION_COLUMNS: TableColumn[] = [{ key: "step", label: "Step" }, { key: "result", label: "Result" }, STATUS_COLUMN];

const MAP_STATS = new Set([
  "end_proven", "stop_reason", "completion_status", "pos", "opened_or_held", "held", "opened", "shared_label_rows",
  "next", "identity_unproven", "stopped_at", "mapped_items", "opened_items",
]);
const HIDDEN = new Set(["row", STATUS_KEY, NOTE_KEY]);
const STEP_KEYS = ["step", "action", "task", "item", "name", "title", "row"];

export type RowStatus = "succeeded" | "failed" | "partial";

const STATUS_WORDS: Record<string, RowStatus> = {
  succeeded: "succeeded", success: "succeeded", successful: "succeeded", ok: "succeeded", done: "succeeded",
  completed: "succeeded", complete: "succeeded",
  failed: "failed", fail: "failed", failure: "failed", error: "failed",
  partial: "partial", partially: "partial",
};

const isRecord = (v: unknown): v is Row => v !== null && typeof v === "object" && !Array.isArray(v);
const present = (v: unknown): boolean => v !== null && v !== undefined && !(typeof v === "string" && v.trim() === "");

function rowStatus(raw: unknown): RowStatus | undefined {
  if (!present(raw)) return undefined;
  const word = String(raw).trim().toLowerCase();
  return Object.hasOwn(STATUS_WORDS, word) ? STATUS_WORDS[word] : undefined;
}

export function isFailedRowStatus(raw: unknown): boolean {
  return rowStatus(raw) === "failed";
}

function plain(text: string): string {
  return text.replace(/[*`]+/g, "").replace(/^#+\s*/, "").replace(/\s+/g, " ").trim();
}

function clip(text: string, max: number): string {
  const t = plain(text);
  if (t.length <= max) return t;
  const room = t.slice(0, max - 1);
  const space = room.lastIndexOf(" ");
  return `${(space >= max / 2 ? room.slice(0, space) : room).replace(/[\s,;:.–—-]+$/, "")}…`;
}

function columnLabel(key: string, label?: unknown): string {
  const words = typeof label === "string" && plain(label) !== ""
    ? plain(label)
    : plain(key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ")).toLowerCase();
  const cased = words === words.toLowerCase() ? words.charAt(0).toUpperCase() + words.slice(1) : words;
  const fit = cased.length <= LABEL_MAX ? cased : clip(cased, LABEL_MAX);
  return fit === "" ? "Column" : fit;
}

function parseSchema(schema: unknown): TableColumn[] | undefined {
  if (!Array.isArray(schema)) return undefined;
  const out: TableColumn[] = [];
  for (const entry of schema) {
    const key = typeof entry === "string" ? entry.trim() : isRecord(entry) && typeof entry.key === "string" ? entry.key.trim() : "";
    if (key === "" || key === STATUS_KEY || key === NOTE_KEY || out.some((c) => c.key === key)) continue;
    out.push({ key, label: columnLabel(key, isRecord(entry) ? entry.label : undefined) });
  }
  return out.length > 0 ? out : undefined;
}

export function schemaKeys(schema: unknown): string[] | undefined {
  if (!Array.isArray(schema)) return undefined;
  const keys = schema
    .map((e) => (typeof e === "string" ? e : isRecord(e) && typeof e.key === "string" ? e.key : ""))
    .filter((k) => k.trim() !== "");
  return keys.length > 0 ? keys : undefined;
}

function statusOf(row: Row): { status: RowStatus; note?: string } {
  const raw = row[STATUS_KEY];
  const given = typeof row[NOTE_KEY] === "string" && plain(row[NOTE_KEY] as string) !== "" ? plain(row[NOTE_KEY] as string) : undefined;
  if (!present(raw)) return { status: "succeeded", ...(given ? { note: clip(given, NOTE_MAX) } : {}) };
  const word = rowStatus(raw);
  if (word) return { status: word, ...(given ? { note: clip(given, NOTE_MAX) } : {}) };
  const original = `status given: ${plain(String(raw))}`;
  return { status: "partial", note: clip(given ? `${original}; ${given}` : original, NOTE_MAX) };
}

function withStatus(cells: Row, source: Row): Row {
  const { status, note } = statusOf(source);
  return { ...cells, [STATUS_KEY]: status, ...(note ? { [NOTE_KEY]: note } : {}) };
}

const dataKeys = (row: Row): string[] => Object.keys(row).filter((k) => !HIDDEN.has(k) && !MAP_STATS.has(k));
const valueKey = (s: string): string => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
const nameKey = (s: string): string => valueKey(s).replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
const cellText = (v: unknown): string => (typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v));

function resolveKind(given: unknown, rows: Row[]): TableKind {
  const k = typeof given === "string" ? given.trim().toLowerCase() : "";
  if ((TABLE_KINDS as readonly string[]).includes(k)) return k as TableKind;
  if (rows.length > 0 && rows.every((r) => "field" in r && "value" in r)) return "lookup";
  if (rows.length > 0 && rows.every((r) => "step" in r || "action" in r)) return "action";
  return "list";
}

function lookupRows(rows: Row[]): Row[] {
  const seen = new Map<string, number>();
  for (const r of rows) for (const k of dataKeys(r)) if (k !== "field" && k !== "value") seen.set(k, (seen.get(k) ?? 0) + 1);
  type Fact = { field: string; value: unknown; source: Row; explicit: boolean };
  const facts: Fact[] = [];
  for (const r of rows) {
    const keys = dataKeys(r);
    if (typeof r.field === "string" && plain(r.field) !== "") {
      facts.push({ field: plain(r.field), value: present(r.value) ? r.value : null, source: r, explicit: true });
    }
    const id = typeof r.row === "string" && plain(r.row) !== "" ? plain(r.row) : undefined;
    let any = false;
    for (const k of keys) {
      if (k === "field" || k === "value") { any = true; continue; }
      any = true;
      const label = columnLabel(k);
      facts.push({ field: id && (seen.get(k) ?? 0) > 1 ? `${id} · ${label}` : label, value: present(r[k]) ? r[k] : null, source: r, explicit: false });
    }
    if (!any && id) facts.push({ field: id, value: null, source: r, explicit: false });
  }
  const out: Fact[] = [];
  for (const f of facts) {
    const twin = out.findIndex((o) => nameKey(o.field) === nameKey(f.field)
      && (f.value === null || o.value === null || valueKey(cellText(o.value)) === valueKey(cellText(f.value))));
    if (twin < 0) { out.push(f); continue; }
    const o = out[twin]!;
    const filled = o.value === null && f.value !== null;
    out[twin] = {
      field: !o.explicit && f.explicit ? f.field : o.field,
      value: filled ? f.value : o.value,
      source: filled ? f.source : o.source,
      explicit: o.explicit || f.explicit,
    };
  }
  return out.map((f) => withStatus({ field: f.field, value: f.value }, f.source));
}

function actionRows(rows: Row[]): Row[] {
  const out: Row[] = [];
  for (const r of rows) {
    const stepKey = STEP_KEYS.find((k) => present(r[k]));
    const rest = dataKeys(r).filter((k) => k !== stepKey && k !== "result" && present(r[k]));
    const result = present(r.result)
      ? r.result
      : rest.length > 0 ? rest.map((k) => `${columnLabel(k)}: ${cellText(r[k])}`).join("; ") : null;
    if (stepKey === undefined && result === null) continue;
    const step = stepKey === undefined ? null : r[stepKey];
    if (out.some((o) => nameKey(cellText(o.step)) === nameKey(cellText(step)) && valueKey(cellText(o.result)) === valueKey(cellText(result)))) continue;
    out.push(withStatus({ step, result }, r));
  }
  return out;
}

function listColumns(rows: Row[], schema: TableColumn[] | undefined): TableColumn[] {
  if (schema) return schema.slice(0, MAX_LIST_COLUMNS);
  const keys = [...new Set(rows.flatMap((r) => dataKeys(r).filter((k) => present(r[k]))))];
  const naming = keys.some((k) => /^(?:item|name|title|label)$/i.test(k));
  const withId = !naming && rows.some((r) => present(r.row)) ? ["row", ...keys] : keys;
  return withId.slice(0, MAX_LIST_COLUMNS).map((key) => ({ key, label: key === "row" ? "Item" : columnLabel(key) }));
}

function listRows(rows: Row[], columns: TableColumn[], named: boolean): Row[] {
  const out: Row[] = [];
  for (const r of rows) {
    const cells: Row = {};
    for (const c of columns) cells[c.key] = present(r[c.key]) ? r[c.key] : null;
    const empty = columns.length > 0 && columns.every((c) => cells[c.key] === null);
    const shaped = withStatus(present(r.row) && !("row" in cells) ? { row: r.row, ...cells } : cells, r);
    if (named && empty && shaped[STATUS_KEY] === "succeeded") continue;
    out.push(shaped);
  }
  return out;
}

function tableTitle(title: unknown, summary: unknown): string | undefined {
  const source = typeof title === "string" && plain(title) !== ""
    ? title
    : typeof summary === "string" ? (summary.split(/(?<=[.!?])\s/)[0] ?? "") : "";
  return plain(source) === "" ? undefined : clip(source, TITLE_MAX);
}

export function shapeResultTable(input: { kind?: unknown; title?: unknown; summary?: unknown; schema?: unknown; rows: unknown[] }): ResultTable {
  const rows = input.rows.filter(isRecord);
  const schema = parseSchema(input.schema);
  const title = tableTitle(input.title, input.summary);
  const answered = rows.some((r) => present(r.answer));
  let kind: TableKind = answered ? "list" : resolveKind(input.kind, rows);
  if (kind === "lookup") {
    const shaped = lookupRows(rows);
    if (shaped.length > 0 || rows.length === 0) return { kind, ...(title ? { title } : {}), columns: LOOKUP_COLUMNS, rows: shaped };
    kind = "list";
  }
  if (kind === "action") {
    const shaped = actionRows(rows);
    if (shaped.length > 0 || rows.length === 0) return { kind, ...(title ? { title } : {}), columns: ACTION_COLUMNS, rows: shaped };
    kind = "list";
  }
  const named = listColumns(rows, schema);
  const columns = answered
    ? [named.find((c) => c.key === "answer") ?? { key: "answer", label: "Answer" }, ...named.filter((c) => c.key !== "answer")].slice(0, MAX_LIST_COLUMNS)
    : named;
  return { kind: "list", ...(title ? { title } : {}), columns: [...columns, STATUS_COLUMN], rows: listRows(rows, columns, schema !== undefined) };
}
