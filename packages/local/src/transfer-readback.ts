import type { ExtractField, ExtractResult } from "./judge.js";
import { judgeSettings } from "./judge-config.js";

export function fieldNameFromId(resourceId: string): string {
  const local = resourceId.split("/").pop() ?? "";
  const words = local
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .split(/[_\-.\s]+/)
    .filter(Boolean);
  while (words.length > 1 && /^(?:new|edit|et|input|txt|text|field|fld|tv)$/.test(words[0]!)) words.shift();
  return words.join(" ");
}

export const localId = (resourceId: string) => resourceId.split("/").pop() ?? "";

const EDITABLE = /<[\w.$]*(?:EditText|AutoCompleteTextView)\b/;

export type TransferForm = {
  fields: Map<string, string>;
  ids: Set<string>;
  sources: string[];
  image: { mimeType: string; data: string } | null;
};

export function formClosed(form: TransferForm, tree: string): boolean {
  if (EDITABLE.test(tree)) return false;
  for (const id of form.ids) if (id && tree.includes(`id="${id}"`)) return false;
  return true;
}

const SHORT_VALUE = 40;
const norm = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
const long = (v: string) => v.length > SHORT_VALUE;
const compactTree = (tree: string, max: number) => (tree.length > max ? `${tree.slice(0, max)}\n…[truncated]` : tree);

export const positionalName = (n: number) => `field_${n}`;
const positional = (name: string) => /^field_\d+$/.test(name);
type SourcePick = "text" | "image" | "ambiguous" | "none";
const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function showsWhole(tree: string, key: string): boolean {
  const k = key.normalize("NFKC").trim();
  if (Array.from(k).length < 3) return false;
  const body = k.split(/\s+/).map(escapeRe).join("\\s+");
  return new RegExp(`(?:^|["\\n]|\\\\n|\\s{2,}|:\\s)${body}(?=$|["\\n]|\\\\n|\\s{2,}|[.,;:!?)])`, "iu").test(tree.normalize("NFKC"));
}

export function buildTransferInput(form: TransferForm, saved: string) {
  const entries = [...form.fields.entries()];
  const cp = (t: string) => Array.from(t).length;
  const keyIndex = entries.findIndex(([name]) => !positional(name));
  const [keyName, keyValue] = keyIndex >= 0 ? entries[keyIndex]! : ["", ""];
  const candidates = keyIndex >= 0 ? [...new Set(form.sources.filter((t) => showsWhole(t, keyValue)))] : [];
  const sourcePick: SourcePick = candidates.length === 1 ? "text" : candidates.length > 1 ? "ambiguous" : form.image && keyIndex >= 0 ? "image" : "none";
  const image = sourcePick === "image" ? form.image : null;
  const picked = sourcePick === "text" ? candidates : [];
  const head = image
    ? "SOURCE: the attached image, which the agent read before filling the form.\n"
    : "SOURCE (what was read before filling the form):\n";
  const source = picked.map((t) => compactTree(t, 8_000)).join("\n---\n");
  const savedText = compactTree(saved, 12_000);
  const where = image ? "In the attached image" : "In SOURCE";
  const readback = judgeSettings().checks.transferReadback;
  const sourceFields: Record<string, ExtractField> = {};
  const savedFields: Record<string, ExtractField> = {};
  entries.forEach(([name, value], k) => {
    if (positional(name)) return;
    savedFields[`f${k}`] = { type: "text", instructions: readback.saved(name) };
    if (k === keyIndex || long(value) || (sourcePick !== "text" && sourcePick !== "image")) return;
    const others = entries.filter(([n, v], j) => j !== keyIndex && n !== name && !positional(n) && !long(v)).map(([n, v]) => `${n} ${JSON.stringify(v)}`);
    sourceFields[`f${k}`] = {
      type: "text",
      instructions: readback.source({ where, name, keyName, keyValue, others }),
    };
  });
  return {
    source: { state: head + source, fields: sourceFields, section: [cp(head), cp(head) + cp(source)] as [number, number] },
    saved: { state: savedText, fields: savedFields, section: [0, cp(savedText)] as [number, number] },
    names: entries.map(([name]) => name),
    typed: entries.map(([, value]) => value),
    keyIndex,
    sourcePick,
    image,
    withImage: image !== null,
  };
}

type FieldCheck = "same" | "differs" | "missing" | "key" | "long" | "unnamed";
type DiffClass = "exact" | "case_space" | "affix" | "other";
function diffClass(typed: string, got: string): DiffClass {
  if (got === typed) return "exact";
  const [a, b] = [norm(typed), norm(got)];
  if (a === b) return "case_space";
  if (a && b && (a.startsWith(b) || a.endsWith(b) || b.startsWith(a) || b.endsWith(a))) return "affix";
  return "other";
}
export function transferRow(f: TransferOutcome["fields"][number]) {
  const cls = (got: string | null) => (got === null ? null : diffClass(f.typed, got));
  return {
    field: f.name, source: f.sourceCheck, saved: f.savedCheck, source_class: cls(f.source), saved_class: cls(f.saved),
    typed_len: f.typed.length, source_len: f.source?.length ?? null, saved_len: f.saved?.length ?? null,
  };
}
type TransferOutcome = {
  fields: Array<{ name: string; typed: string; source: string | null; saved: string | null; sourceCheck: FieldCheck; savedCheck: FieldCheck }>;
  sourceDiffers: number;
  savedDiffers: number;
  missing: number;
};

export function transferOutcome(source: ExtractResult | null, saved: ExtractResult | null, input: ReturnType<typeof buildTransferInput>): TransferOutcome {
  const read = (result: ExtractResult | null, part: { state: string; section: [number, number] }, key: string, imageOk: boolean): string | null => {
    const a = result?.answers[key];
    if (!a || typeof a.value !== "string" || !a.value.trim() || a.pNull === null || a.pNull >= 0.5) return null;
    if (a.span === null) return imageOk ? a.value : null;
    const [from, to] = part.section;
    const [start, end] = a.span;
    if (start < from || end > to || Array.from(part.state).slice(start, end).join("") !== a.value) return null;
    return a.value;
  };
  const check = (typed: string, got: string | null): FieldCheck => (got === null ? "missing" : norm(got) === norm(typed) ? "same" : "differs");
  const fields = input.names.map((name, k) => {
    const typed = input.typed[k]!;
    if (positional(name)) return { name, typed, source: null, saved: null, sourceCheck: "unnamed" as const, savedCheck: "unnamed" as const };
    const skip: FieldCheck | null = k === input.keyIndex ? "key" : long(typed) ? "long" : null;
    const src = skip ? null : read(source, input.source, `f${k}`, input.withImage);
    const sav = read(saved, input.saved, `f${k}`, false);
    return { name, typed, source: src, saved: sav, sourceCheck: skip ?? check(typed, src), savedCheck: check(typed, sav) };
  });
  return {
    fields,
    sourceDiffers: fields.filter((f) => f.sourceCheck === "differs").length,
    savedDiffers: fields.filter((f) => f.savedCheck === "differs").length,
    missing: fields.filter((f) => f.sourceCheck === "missing" || f.savedCheck === "missing").length,
  };
}
