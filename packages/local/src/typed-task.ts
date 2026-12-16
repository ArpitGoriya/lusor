import { parseTree } from "./element-ids.js";
import { Guard } from "typebox/guard";

const WRAP_CUTS = ["\n\nIf the task asks a question", "\nIf the task asks a question", "\n\nNo human is available",
  "\nNo human is available", "\n\nFollow these steps"];

function taskFromPrompt(t: string): string {
  const i = t.indexOf("Task:\n");
  const s = i >= 0 ? t.slice(i + 6) : t;
  return cutWrapper(s);
}

function cutWrapper(s: string): string {
  const cuts = WRAP_CUTS.map((c) => s.indexOf(c)).filter((n) => n >= 0);
  return s.slice(0, cuts.length ? Math.min(...cuts) : s.length).trim();
}

export function promptTask(prompt: string): string {
  const wrapped = prompt.match(/<user_task>\n?([\s\S]*?)\n?<\/user_task>/);
  return wrapped ? cutWrapper(wrapped[1]!) : taskFromPrompt(prompt);
}

export function toks(s: string | null | undefined): string[] {
  return (s ?? "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

export function alnum(s: string | null | undefined): string {
  return (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function payloadIn(p: string, typed: string): boolean {
  return alnum(typed).includes(alnum(p));
}

const STRIP_CHARS = "\"'“”‘’ ";
function normText(s: string | null | undefined): string {
  let t = (s ?? "").trim().toLowerCase();
  let a = 0;
  let b = t.length;
  while (a < b && STRIP_CHARS.includes(t[a]!)) a++;
  while (b > a && STRIP_CHARS.includes(t[b - 1]!)) b--;
  t = t.slice(a, b).replace(/\s+/g, " ");
  return t.replace(/[\s.!?,;:]+$/, "");
}

function normValue(s: unknown): { num: boolean; v: string | number } {
  const t = normText(String(s));
  const m = t.match(/^\$?\s*(-?[\d,]*\.?\d+)\s*(usd|\$)?$/);
  if (m) {
    const v = Number.parseFloat(m[1]!.replace(/,/g, ""));
    if (Number.isFinite(v)) return { num: true, v: Math.round(v * 1e6) / 1e6 };
  }
  return { num: false, v: t };
}

function valueMatches(taskV: string, got: string): boolean {
  const a = normValue(taskV);
  const b = normValue(got);
  return a.num === b.num && a.v === b.v;
}

export const QUOTE = `(["“][^"“”]{1,400}["”]|(?<![A-Za-z0-9])['‘](?:[^'‘’]|(?<=[A-Za-z0-9])['’](?=[A-Za-z0-9])){1,400}?['’](?![A-Za-z0-9]))`;
const unq = (q: string) => q.slice(1, -1);
const TRANSFORM = /\b(translat\w*|summar\w*|paraphras\w*|rewrit\w*|reword\w*|rephras\w*|shorten\w*|reverse\w*|encod\w*|encrypt\w*|convert\w*|in your own words)\b/i;
const INSTRUCTION_START = /^(tell|ask|say|saying|let|remind|inform|invite|thank|wish|explain|describe|summari[sz]e|translate|write|compose|draft|reply|respond|mention|request|suggest|propose|apologi[sz]e|congratulate|notify|warn|encourage|greet|update|something|anything|a (short|brief|polite|friendly|quick|warm)\b)\b/i;
const REFERENCE_START = /^(whatever|what|today'?s|the (address|total|sum|result|answer|date|time|number|name|contents?|text|value|amount|average|code|link|url|title|location|clipboard|current)\b)/i;
const APP_TAIL = /\.?\s+(in|using|via|on) (the )?([A-Z][\w-]*)( [A-Z][\w-]*)*( app)?\s*\.?\s*$/;

function sentenceAfter(s: string): string {
  const t = s.trim();
  const m = t.match(/[.!?]+\s+(?=[A-Z])/);
  const out = m ? t.slice(0, m.index) : t;
  return out.replace(APP_TAIL, "").trim();
}

const CONTAINER = String.raw`(?:note|file|document|text|message|body|description)(?:\s+[\w-]+\.[A-Za-z0-9]{1,5})?`;
const WHERE = String.raw`(?:(?:to|at|on|in|into)\s+)?(?:the\s+)?(?:very\s+)?(?:top|bottom|end|beginning|start)\s+of\s+(?:(?:the|this|that|my|your)\s+)?${CONTAINER}|(?:to|into|in)\s+(?:the|this|that|my|your)\s+${CONTAINER}`;
const TEXT_NOUN = String.raw`the\s+(?:following\s+)?(?:text|line|sentence|phrase|words)|(?:text|line|sentence|phrase|words)(?=\s*:)`;
const VERB_ANCHOR = new RegExp(String.raw`\b(?:add|append|prepend|insert|type|write|enter|put)\s+(?:(${WHERE})\s*,?\s+)?(?:(${TEXT_NOUN})(?:\s*:\s*|\s+))?|\breplace\s+(?:the\s+)?(?:text|contents?|body)(?:\s+of\s+(?:(?:the|this|that|my|your)\s+)?${CONTAINER})?\s+with\s+`, "gi");
const LEAD_REFERENCE = /^(a|an|the|this|that|these|those|my|your|his|her|their|its|our|some|any|each|every|all|it|them|you|from|of|in|on|at|to|into|for|with|by|between|after|before|below|above|under|which|shown|displayed|written)\b/;
const LOCATION_TAIL = new RegExp(String.raw`\s+(?:${WHERE})\s*[.!?]*$`, "i");
const CONTINUES = /(,|\b(and|then))\s+(then\s+)?(save|rename|share|send|close|open|tap|click|press|leave|return|exit|go|delete|move|copy|make sure|ensure)\b/i;
const DESTINATION = /\b(to|into|in|on)\s+(the|this|that|my|your)\b/i;
const FILE_LEAD = /^[\w-]+\.[A-Za-z0-9]{1,5}\s*:/;

interface Extracted { p: string; end: number }
const lead = (s: string) => s.length - s.trimStart().length;

function verbPayloads(task: string): Extracted[] {
  const out: Extracted[] = [];
  for (const m of task.matchAll(VERB_ANCHOR)) {
    const start = m.index! + m[0].length;
    const rest = task.slice(start);
    const q = rest.match(new RegExp(`^${QUOTE}`));
    if (q) {
      const p = unq(q[1]!);
      out.push({ p, end: start + 1 + p.length });
      continue;
    }
    if (m[1] === undefined && m[2] === undefined && !/^replace/i.test(m[0])) continue;
    const line = rest.split("\n")[0]!;
    const p = sentenceAfter(line).replace(LOCATION_TAIL, "").trim();
    if (/^[A-Za-z0-9]/.test(p) && !LEAD_REFERENCE.test(p) && !CONTINUES.test(p) && !DESTINATION.test(p) && !FILE_LEAD.test(p) && p.length <= 400) {
      out.push({ p, end: start + lead(line) + p.length });
    }
  }
  return out;
}

function payloads(task: string): Extracted[] {
  if (TRANSFORM.test(task)) return [];
  const out: Extracted[] = [];
  for (const m of task.matchAll(/\b(following text|with the text|message\s*:)/gi)) {
    const head = task.slice(0, m.index);
    const ends = [...head.matchAll(/[.!?]\s+(?=[A-Z])/g)].map((mm) => mm.index! + mm[0].length);
    const sentStart = ends.length ? Math.max(...ends) : 0;
    if (/\b(for example|for instance|e\.g\.|such as)\b/i.test(head.slice(sentStart))) continue;
    const start = m.index! + m[0].length;
    const rest = task.slice(start);
    const end = rest.match(/[.!?]+\s+(?=[A-Z])/);
    const seg = end ? rest.slice(0, end.index) : rest;
    const q = rest.match(new RegExp(QUOTE));
    if (q && q.index! < seg.length) {
      const p = unq(q[1]!);
      out.push({ p, end: start + q.index! + 1 + p.length });
    } else if (m[1]!.toLowerCase().startsWith("message")) {
      const p = sentenceAfter(rest);
      out.push({ p, end: start + lead(rest) + p.length });
    } else {
      const c = seg.indexOf(":");
      const body = c >= 0 ? rest.slice(c + 1) : rest;
      const p = sentenceAfter(body);
      out.push({ p, end: start + (c >= 0 ? c + 1 : 0) + lead(body) + p.length });
    }
  }
  for (const m of task.matchAll(new RegExp(`\\b(content|text|body|message) of \\S+ to ${QUOTE}`, "gi"))) {
    const p = unq(m[2]!);
    out.push({ p, end: m.index! + m[0].length - m[2]!.length + 1 + p.length });
  }
  for (const m of task.matchAll(new RegExp(`\\b(description|content|body)( should be| is|:)?\\s+${QUOTE}`, "gi"))) {
    const p = unq(m[3]!);
    out.push({ p, end: m.index! + m[0].length - m[3]!.length + 1 + p.length });
  }
  out.push(...verbPayloads(task));
  const res: Extracted[] = [];
  for (const raw of out) {
    const p = raw.p.trim();
    if (toks(p).length === 0 || INSTRUCTION_START.test(p) || REFERENCE_START.test(p) || /\bclipboard\b/i.test(p)) continue;
    if (!res.some((r) => r.p === p)) res.push({ p, end: raw.end - raw.p.length + lead(raw.p) + p.length });
  }
  return res;
}

function written(task: string, x: Extracted): string {
  return x.p + (task.slice(x.end).match(/^[.!?]+/)?.[0] ?? "");
}

interface TaskRecord {
  kind: string;
  title: string | null;
  titleKey: string | null;
  table?: boolean;
  fields: Map<string, string>;
}

function camelTokens(k: string): string[] {
  return k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^A-Za-z0-9]+/).filter(Boolean);
}

function records(task: string): TaskRecord[] {
  const recs: TaskRecord[] = [];
  const lines = task.split("\n");
  let cur: TaskRecord | null = null;
  for (const ln of lines) {
    const m0 = ln.match(/^([A-Z][\w ]{0,30}):\s*(\S.*)$/);
    const m1 = ln.match(/^\s+([A-Za-z][\w ]{0,30}):\s*(.*\S)\s*$/);
    if (m0 && !ln.startsWith(" ") && !ln.startsWith("\t")) {
      cur = { kind: m0[1]!.trim(), title: m0[2]!.trim(), titleKey: m0[1]!.trim(), fields: new Map() };
      recs.push(cur);
    } else if (m1 && cur !== null) {
      cur.fields.set(m1[1]!.trim(), m1[2]!.trim());
    } else if (!ln.trim()) {
      cur = null;
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i]!;
    if ((ln.match(/\|/g) ?? []).length >= 2 && !recs.some((r) => r.table)) {
      const hdr = ln.split("|").map((h) => h.trim());
      for (const ln2 of lines.slice(i + 1)) {
        const cells = ln2.split("|").map((c) => c.trim());
        if (cells.length !== hdr.length) break;
        const fields = new Map<string, string>();
        hdr.slice(1).forEach((h, j) => fields.set(h, cells[j + 1]!));
        recs.push({ kind: "row", title: cells[0]!, titleKey: hdr[0]!, table: true, fields });
      }
      break;
    }
  }
  const m = task.match(/following details:\s*([\s\S]+)/i);
  if (m) {
    const body = m[1]!.trim().split(/\.\s+(?=[A-Z])|\.$/)[0]!;
    const fields = new Map<string, string>();
    for (const p of body.split(/,\s*(?=[A-Z][\w ]{0,30}:)/)) {
      const c = p.indexOf(":");
      if (c >= 0) fields.set(p.slice(0, c).trim(), p.slice(c + 1).trim());
    }
    recs.push({ kind: "details", title: null, titleKey: null, fields });
  }
  return recs.filter((r) => r.fields.size >= 2);
}

const WIDGET = new Set(["edt", "et", "edit", "text", "txt", "input", "field", "view", "tv", "til", "new", "value", "box", "layout",
  "etxt", "textfield", "edittext"]);

export function ridCore(rid: string | null | undefined): string[] {
  if (!rid) return [];
  return camelTokens(rid.split("/").at(-1)!).filter((t) => !WIDGET.has(t));
}

function keyNorm(k: string): string {
  return camelTokens(k).join("");
}

const TITLE = "__title__";

function bindKey(rec: TaskRecord, rid: string | null | undefined, hint: string | null | undefined): string | null {
  const core = ridCore(rid);
  if (core.length === 1 && (core[0] === "name" || core[0] === "title") && rec.title) return TITLE;
  if (core.length) {
    for (const k of rec.fields.keys()) {
      const kt = camelTokens(k);
      if (core.every((t) => kt.includes(t)) && core.includes(kt[0]!)) return k;
    }
  }
  if (hint) {
    const h = keyNorm(hint);
    for (const k of rec.fields.keys()) if (keyNorm(k) === h) return k;
    if (rec.title && rec.titleKey && keyNorm(rec.titleKey) === h) return TITLE;
  }
  return null;
}

interface UiElement { cls: string; rid: string | null; text: string | null; byLabel?: boolean; ios?: boolean }
export type Ui = Map<number, UiElement>;

const EL = /^\s*\[(\d+)\]<([\w.$]+)((?:\s+[\w-]+="[^"]*")*)\s*\/?>\s*(.*?)\s*\[-?\d+,-?\d+\]\[-?\d+,-?\d+\]/gm;

export function rawDecode(t: string): unknown {
  let depth = 0;
  let inStr = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inStr) {
      if (ch === "\\") i++;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") {
      if (--depth === 0) {
        try { return JSON.parse(t.slice(0, i + 1)); } catch { return undefined; }
      }
    }
  }
  return undefined;
}

export function parseUi(text: string): Ui | null {
  let t = text;
  const i = t.indexOf('{"snapshot_id"');
  if (i >= 0) {
    const obj = rawDecode(t.slice(i));
    if (Guard.IsObject(obj)) t = typeof obj.elements === "string" && obj.elements ? obj.elements : "";
  }
  const ui: Ui = new Map();
  for (const m of t.matchAll(EL)) {
    const attrs = new Map([...m[3]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!] as const));
    const q = m[4]!.match(/^"((?:[^"\\]|\\.)*)"/);
    let txt: string | null = null;
    if (q) {
      try { txt = JSON.parse(`"${q[1]}"`) as string; } catch { txt = q[1]!; }
    }
    ui.set(Number(m[1]), { cls: m[2]!, rid: attrs.get("id") ?? null, text: txt });
  }
  if (!ui.size) {
    const { nodes, ios } = parseTree(t.replace(/^([ \t]+)\[(\d+)\] /gm, "[$2] $1"));
    if (ios) {
      for (const n of nodes) {
        if (n.index === null) continue;
        const parts = isEditElement({ cls: n.cls, ios: true }) ? [n.val, n.label, n.placeholder] : [n.label, n.val, n.placeholder];
        ui.set(n.index, { cls: n.cls, rid: n.rid || null, text: parts.find((p) => p) ?? null, ios: true });
      }
    }
  }
  return ui.size ? ui : null;
}

export type Args = Record<string, unknown>;
export interface Call { name: string; args: Args }

export function chainSteps(args: Args): Call[] {
  const out: Call[] = [];
  let lastTap: Args | null = null;
  if (!Array.isArray(args.steps)) return out;
  for (const step of args.steps) {
    if (!Guard.IsObjectNotArray(step)) continue;
    const p: Args = step.params && typeof step.params === "object" ? { ...step.params } : {};
    if (step.verb === "tap_element") {
      const named: Args = {};
      for (const k of ["index", "target"]) if (k in p) named[k] = p[k];
      lastTap = Object.keys(named).length ? named : null;
    } else if (step.verb === "type" && !("index" in p) && !("target" in p) && lastTap) {
      Object.assign(p, { _from_tap: true, ...lastTap });
    }
    out.push({ name: String(step.verb), args: p });
  }
  return out;
}

const SAVE_SET = new Set(["save", "send", "sms", "mms", "send sms", "submit", "ok", "done", "create", "confirm", "apply", "update", "rename"]);
const EDIT_CLASS = /EditText|TextField|AutoComplete|TextInput/i;
const isEditElement = (el: { cls: string; ios?: boolean }): boolean => EDIT_CLASS.test(el.cls) || (el.ios === true && el.cls === "TextView");
const ROLE_SKIP = new Set(["name", "title", "search", "query", "ext", "extension", "url", "number", "phone", "recipient", "address",
  "to", "subject", "filename", "file", "label", "find", "filter", "rename", "contact"]);

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

export function tapLabel(result: string, args: Args, ui: Ui): string {
  const m = result.match(/^Tapped "([^"]*)"/);
  if (m) return m[1]!;
  if (isInt(args.index)) return ui.get(args.index)?.text ?? "";
  return typeof args.target === "string" ? args.target : "";
}

const KEYCODE_ENTER = 66;
const KEYCODE_NUMPAD_ENTER = 160;

export function isEnterPress(name: string, args: Args): boolean {
  if (name === "key") return [KEYCODE_ENTER, KEYCODE_NUMPAD_ENTER].includes(Number(args.keyCode)) || (typeof args.key === "string" && /^(?:enter|return)$/i.test(args.key.trim()));
  return name === "type" && typeof args.text === "string" && /^[\r\n]+$/.test(args.text);
}

export function isIrreversible(name: string, args: Args, label: string): boolean {
  if (isEnterPress(name, args)) return true;
  if (name !== "tap_element" && name !== "tap") return false;
  return args.irreversible === true || SAVE_SET.has(normText(label));
}

type FieldKey = number | string | null;
interface Typed { V: string; rid: string | null; label: string | null; roleSkip: boolean; unsourced: boolean; bound: { rec: TaskRecord; key: string } | null }

export interface Fire {
  check: "C1s" | "C2s" | "C1d" | "C2d";
  field: string | null;
  typed: string;
  taskValue: string | string[];
  quoted?: string[];
  record?: string | null;
  key?: string;
}

export class TypedTaskCheck {
  readonly payloads: string[];
  readonly records: TaskRecord[];
  private readonly written: Map<string, string>;
  private readonly taskToks: Set<string>;
  private readonly once = new Set<string>();
  private cur: TaskRecord | null = null;
  private model = new Map<FieldKey, string>();
  private since = new Map<FieldKey, Typed>();
  private focus: FieldKey = null;

  constructor(readonly task: string) {
    const found = payloads(task);
    this.payloads = found.map((x) => x.p);
    this.written = new Map(found.map((x) => [x.p, written(task, x)]));
    this.records = records(task);
    this.taskToks = new Set(toks(task));
  }

  get applies(): boolean { return this.payloads.length > 0 || this.records.length > 0; }

  gate(point: "tap" | "done"): Fire[] {
    const fires: Fire[] = [];
    const c1 = point === "tap" ? "C1s" : "C1d";
    const c2 = point === "tap" ? "C2s" : "C2d";
    const fire = (f: Fire, okey: string) => {
      const id = `${f.check}\u0000${okey}`;
      if (this.once.has(id)) return;
      this.once.add(id);
      fires.push(f);
    };
    if (this.payloads.length) {
      const vals = [...this.since.values()].filter((x) => !x.roleSkip);
      const bad = vals.find((x) => x.unsourced);
      if (bad && !vals.some((x) => this.payloads.some((p) => payloadIn(p, x.V)))) {
        if (!this.once.has("C1s\u0000") || c1 === "C1s") fire({ check: c1, field: bad.rid, typed: bad.V, taskValue: this.payloads, quoted: this.payloads.map((p) => this.written.get(p) ?? p) }, "");
      }
    }
    for (const x of this.since.values()) {
      if (!x.bound) continue;
      const { rec, key } = x.bound;
      const want = rec.fields.get(key)!;
      if (valueMatches(want, x.V)) continue;
      const okey = `${rec.title}\u0000${key}`;
      if (c2 === "C2d" && this.once.has(`C2s\u0000${okey}`)) continue;
      fire({ check: c2, field: x.rid, typed: x.V, taskValue: want, record: rec.title, key }, okey);
    }
    return fires;
  }

  apply(call: Call, result: string, ui: Ui): void {
    const a = call.args;
    if (isIrreversible(call.name, a, tapLabel(result, a, ui))) {
      if (this.records.length > 1) this.cur = null;
      this.model = new Map();
      this.since = new Map();
    }
    if (call.name === "tap_element" && isInt(a.index)) {
      const el0 = ui.get(a.index);
      if (el0 && isEditElement(el0)) this.focus = a.index;
    }
    if (call.name !== "type" || typeof a.text !== "string") return;
    const T = a.text;
    let idx: FieldKey = isInt(a.index) ? a.index : this.focus;
    let el: UiElement | undefined = isInt(idx) ? ui.get(idx) : undefined;
    if (!isInt(a.index) && typeof a.target === "string") {
      idx = `label:${a.target}`;
      el = { cls: "EditText", rid: null, text: a.target, byLabel: true };
    }
    const prior = this.model.has(idx) ? this.model.get(idx)! : (el?.text ?? "");
    const V = a.clear === false ? prior + T : T;
    const took = !result.includes("Nothing was typed");
    if (took) {
      this.model.set(idx, V);
      this.focus = idx;
    }
    const core = new Set([...ridCore(el?.rid), ...(el?.byLabel ? toks(el.text) : [])]);
    const info: Typed = {
      V, rid: el?.rid ?? null, label: el?.byLabel ? el.text : null, roleSkip: [...core].some((t) => ROLE_SKIP.has(t)),
      unsourced: toks(V).some((t) => /[a-z]/.test(t) && !this.taskToks.has(t)), bound: null,
    };
    if (this.records.length && el && (isInt(a.index) || el.byLabel) && isEditElement(el)) {
      let rec: TaskRecord | null = null;
      if (this.records.length === 1) rec = this.records[0]!;
      else {
        for (const r of this.records) {
          if ([...ui].some(([k2, x]) => k2 !== idx && isEditElement(x) && normText(x.text) === normText(r.title))) rec = r;
        }
        for (const r of this.records) if (normText(V) === normText(r.title)) rec = this.cur = r;
        rec = rec ?? this.cur;
      }
      let k = rec ? bindKey(rec, el.rid, el.text) : null;
      if (!k) {
        const { text } = el;
        const prev = [...this.since.values()].find((x) => x.bound && text !== null && normText(x.V) === normText(text));
        if (prev?.bound) ({ rec, key: k } = prev.bound);
      }
      if (rec && k && k !== TITLE) info.bound = { rec, key: k };
    }
    if (took) {
      if (info.bound) {
        const b = info.bound;
        this.since = new Map([...this.since].filter(([, x]) => !x.bound || x.bound.rec.title !== b.rec.title || x.bound.key !== b.key));
      }
      this.since.set(idx, info);
    }
  }

  typedFields(): Array<{ V: string; rid: string | null; label: string | null }> {
    return [...this.since.values()].map((x) => ({ V: x.V, rid: x.rid, label: x.label }));
  }

  onceMarks(): string[] {
    return [...this.once];
  }

  restoreOnce(marks: Iterable<string>): void {
    for (const m of marks) {
      if (this.once.size >= 256) return;
      if (typeof m === "string" && m) this.once.add(m);
    }
  }

  fork(): TypedTaskCheck {
    const c = Object.create(TypedTaskCheck.prototype) as TypedTaskCheck;
    Object.assign(c, this, { once: new Set(this.once), model: new Map(this.model), since: new Map(this.since) });
    return c;
  }
}

export function refusalText(fires: Fire[], point: "tap" | "enter" | "done", label = ""): string {
  const field = (f: Fire) => (f.field ? `the field "${f.field}"` : "the field");
  const lines = fires.map((f) => f.check.startsWith("C1")
    ? `- the task gives the text ${(f.quoted ?? (f.taskValue as string[])).map((p) => JSON.stringify(p)).join(" or ")}; no field you typed since the last save or send holds it, and ${field(f)} holds ${JSON.stringify(f.typed)}.`
    : `- the task gives the value ${JSON.stringify(f.taskValue)} for ${f.key}${f.record ? ` of "${f.record}"` : ""}; ${field(f)} holds ${JSON.stringify(f.typed)}.`);
  if (point === "enter") {
    return `Nothing was pressed: Enter would save or send text that differs from the task.\n${lines.join("\n")}\n` +
      "Correct the field to the task's text, then press Enter again.";
  }
  return point === "tap"
    ? `Nothing was tapped: ${label ? `"${label}"` : "this tap"} would save or send text that differs from the task.\n${lines.join("\n")}\n` +
      "Correct the field to the task's text, then tap again."
    : `done() refused: text you typed differs from the task.\n${lines.join("\n")}\n` +
      "Correct it on the device to the task's text.";
}
