const DONE_EVIDENCE_KEYS = new Set(["objective_evidence", "key_signals", "no_change_needed"]);

export interface DoneEvidence {
  objective_evidence: string;
  key_signals: string[];
  no_change_needed?: string;
}

export const DONE_EVIDENCE_HINT =
  'done() rejected: `evidence` is required as evidence: { "objective_evidence": "...", "key_signals": ["..."] } (non-empty string `objective_evidence`, non-empty string array `key_signals`, optional string `no_change_needed`). Re-call done now with `evidence` included.';

export function parseDoneEvidence(raw: unknown): DoneEvidence | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const oe = record.objective_evidence;
  const ks = record.key_signals;
  const ncn = record.no_change_needed;
  if (typeof oe !== "string" || oe.trim() === "") return null;
  if (
    !Array.isArray(ks) ||
    ks.length === 0 ||
    !ks.every((s): s is string => typeof s === "string" && s.trim() !== "")
  ) {
    return null;
  }
  if (ncn !== undefined && ncn !== null && typeof ncn !== "string") return null;
  return {
    objective_evidence: oe,
    key_signals: ks,
    ...(typeof ncn === "string" ? { no_change_needed: ncn } : {}),
  };
}

export function stripUnknownDoneEvidenceKeys(args: unknown): unknown {
  if (!args || typeof args !== "object" || Array.isArray(args)) return args;
  const obj = args as Record<string, unknown>;
  if (!("evidence" in obj) || obj.evidence === undefined) return args;
  const ev = obj.evidence;
  if (!ev || typeof ev !== "object" || Array.isArray(ev)) {
    const { evidence: _, ...rest } = obj;
    return rest;
  }
  const record = ev as Record<string, unknown>;
  const parsed = parseDoneEvidence(record);
  if (!parsed) return { ...obj, evidence: {} };
  const unchanged =
    Object.keys(record).every((k) => DONE_EVIDENCE_KEYS.has(k)) &&
    record.no_change_needed !== null;
  return unchanged ? args : { ...obj, evidence: parsed };
}

export function normalizeRows(rows: unknown): Record<string, unknown>[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => asPlainRecord(row))
    .filter((row): row is Record<string, unknown> => row !== null);
}

const DONE_DECLARED_FIELDS = new Set(["summary", "schema", "rows", "evidence", "progress", "reasoning"]);

type AnswerValue = string | number | boolean;
export const answerValue = (v: unknown): v is AnswerValue =>
  (typeof v === "string" && v.trim() !== "") || (typeof v === "number" && Number.isFinite(v)) || typeof v === "boolean";

const STATUS_KEY = /^(?:lusor_status|lusor_status_note|status)$/i;
const STATUS_VALUE_KEY = /^(?:lusor_status|status)$/i;
const ANSWER_FIELD = /^(?:result|value|output|response|final_answer|answer_text)$/i;

function givenStatus(o: Record<string, unknown>): string | null | undefined {
  let lusor: string | undefined;
  let plain: string | undefined;
  for (const [k, v] of Object.entries(o)) {
    if (!STATUS_VALUE_KEY.test(k)) continue;
    const st = typeof v === "string" ? v.trim().toLowerCase() : "";
    if (!LUSOR_STATUS_VALUES.has(st)) return null;
    if (k.toLowerCase() === "lusor_status") lusor = st; else plain = st;
  }
  return lusor ?? plain;
}

function labelledAnswer(x: unknown, path: Record<string, unknown>[] = []): { value: AnswerValue; path: Record<string, unknown>[] } | null {
  if (Array.isArray(x)) {
    for (let i = x.length - 1; i >= 0; i--) { const a = labelledAnswer(x[i], path); if (a) return a; }
    return null;
  }
  const o = asPlainRecord(x);
  if (!o) return null;
  if (answerValue(o.answer)) return { value: o.answer, path: [...path, o] };
  return "rows" in o ? labelledAnswer(o.rows, [...path, o]) : null;
}

export function strayDoneAnswer(params: Record<string, unknown>): { value: AnswerValue; status?: string; from: string; labelled: boolean } | null {
  const topStatus = givenStatus(params);
  if (topStatus === null) return null;
  const stray = Object.keys(params).filter((k) => !DONE_DECLARED_FIELDS.has(k) && !STATUS_KEY.test(k))
    .sort((a, b) => Number(b === "answer") - Number(a === "answer"));
  const withStatus = <T extends object>(a: T, status = topStatus) => ({ ...a, ...(status !== undefined ? { status } : {}) });
  const plain: Array<{ value: AnswerValue; from: string }> = [];
  for (const from of stray) {
    const v = params[from];
    if (from === "answer" && answerValue(v)) return withStatus({ value: v, from, labelled: true });
    let parsed: unknown = v;
    if (typeof v === "string" && /^\s*[[{]/.test(v)) {
      try { parsed = JSON.parse(v); } catch { parsed = undefined; }
    }
    if (parsed !== null && typeof parsed === "object") {
      const a = labelledAnswer(parsed);
      if (!a) continue;
      let status = topStatus;
      for (const o of a.path) {
        const st = givenStatus(o);
        if (st === null) return null;
        if (st !== undefined) status = st;
      }
      return withStatus({ value: a.value, from, labelled: true }, status);
    }
    if (parsed !== undefined && ANSWER_FIELD.test(from) && answerValue(v)) plain.push({ value: v, from });
  }
  return plain.length === 1 ? withStatus({ ...plain[0]!, labelled: false }) : null;
}

export const RESERVED_ROW_COLUMNS = new Set(["row", "lusor_status", "lusor_status_note"]);

const LUSOR_STATUS_VALUES = new Set(["succeeded", "failed", "partial"]);

export function coerceModelRowsStatus(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  if (rows.length === 0) return rows;
  let sawEnumValue = false;
  for (const row of rows) {
    const keys = Object.keys(row);
    if (keys.some((k) => k.toLowerCase() === "lusor_status")) return rows;
    const statusKey = keys.find((k) => k.toLowerCase() === "status");
    if (statusKey === undefined) continue;
    const v = row[statusKey];
    if (v === null || v === undefined || v === "") continue;
    if (typeof v !== "string" || !LUSOR_STATUS_VALUES.has(v.trim().toLowerCase())) return rows;
    sawEnumValue = true;
  }
  if (!sawEnumValue) return rows;
  return rows.map((row) => {
    const statusKey = Object.keys(row).find((k) => k.toLowerCase() === "status");
    if (statusKey === undefined) return row;
    const v = row[statusKey];
    if (typeof v !== "string" || !LUSOR_STATUS_VALUES.has(v.trim().toLowerCase())) return row;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(row)) {
      if (k !== statusKey) out[k] = row[k];
    }
    out.lusor_status = v.trim().toLowerCase();
    return out;
  });
}

export function asPlainRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function findAllowDuplicatePaths(
  schema: Record<string, unknown> | null | undefined,
  rootName: string = "answer",
): string[] {
  const out: string[] = [];
  function walk(node: unknown, path: string): void {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    const n = node as Record<string, unknown>;
    if (n.type === "array") {
      if (n["x-lusor-allow-duplicates"] === true) out.push(path);
      if (n.items && typeof n.items === "object") {
        walk(n.items, `${path}[]`);
      }
    }
    if (n.type === "object" && n.properties && typeof n.properties === "object" && !Array.isArray(n.properties)) {
      const props = n.properties as Record<string, unknown>;
      for (const [key, value] of Object.entries(props)) {
        walk(value, `${path}.${key}`);
      }
    }
    for (const combinatorKey of ["anyOf", "oneOf", "allOf"] as const) {
      const branches = n[combinatorKey];
      if (Array.isArray(branches)) {
        for (const branch of branches) walk(branch, path);
      }
    }
  }
  if (schema) walk(schema, rootName);
  return Array.from(new Set(out));
}
