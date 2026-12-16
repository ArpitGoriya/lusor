import type { JevAnswer, JevQuestion, JevText } from "@lusor/local/checker";
import { alnum, isIrreversible, ridCore, tapLabel, toks, type Args, type TypedTaskCheck, type Ui } from "@lusor/local/typed-task";
import { typedTexts, userWords } from "@lusor/local/typed-provenance";

export type FieldChecker = (purpose: string, req: JevText, questions: Record<string, JevQuestion>, signal: AbortSignal) => Promise<Record<string, JevAnswer>>;

const GIVES_MIN = 0.9;
const SAME_MAX = 0.1;
const COPY_MIN = 0.65;
const TIMEOUT_MS = 5_000;
const WORDS_MIN = 4;
const WORDS_SHARE = 0.8;
const CORPUS_MAX = 16_000_000;
const TYPED_MAX = 2_000;
const TYPED_CHARS_MAX = 250_000;

export class SourceCorpus {
  private text = "";
  private readonly words = new Map<string, number>();
  private readonly typedAt = new Map<string, number>();
  private typedChars = 0;
  private imageAt = Infinity;
  full = false;

  image(): void {
    if (this.imageAt !== Infinity || this.full) return;
    this.imageAt = this.text.length;
    this.text += "|";
  }

  note(s: string): void {
    if (this.full) return;
    const a = alnum(s);
    if (!a) return;
    if (this.text.length + a.length + 1 > CORPUS_MAX) { this.markFull(); return; }
    const at = this.text.length;
    this.text += `${a}|`;
    for (const w of toks(s)) if (!this.words.has(w)) this.words.set(w, at);
  }

  typed(s: string): void {
    if (this.full) return;
    const a = alnum(s);
    if (!a || this.typedAt.has(a)) return;
    if (this.typedAt.size + 1 >= TYPED_MAX || this.typedChars + a.length >= TYPED_CHARS_MAX) { this.markFull(); return; }
    this.typedAt.set(a, this.text.length);
    this.typedChars += a.length;
  }

  private markFull(): void {
    this.full = true;
    this.typedAt.clear();
    this.words.clear();
    this.text = "";
    this.typedChars = 0;
  }

  has(value: string): boolean {
    if (this.full) return true;
    if (this.hasOne(value)) return true;
    const trimmed = value.replace(/(\d\.\d*?)0+(?!\d)/gu, "$1").replace(/(\d)\.(?!\d)/gu, "$1");
    if (trimmed !== value && this.hasOne(trimmed)) return true;
    const lines = value.split(/\n+/u).filter((l) => alnum(l));
    return lines.length > 1 && lines.every((l) => this.hasOne(l));
  }

  private hasOne(value: string): boolean {
    const a = alnum(value);
    if (!a) return true;
    let cut = this.text.length;
    for (const [p, at] of this.typedAt) {
      if (at < cut && p.length >= Math.min(3, a.length) && (a.includes(p) || p.includes(a))) cut = at;
    }
    if (this.imageAt < cut) return true;
    const i = this.text.indexOf(a);
    if (i >= 0 && i + a.length <= cut) return true;
    const w = toks(value);
    if (w.length < WORDS_MIN) return false;
    return w.filter((t) => (this.words.get(t) ?? Infinity) < cut).length >= WORDS_SHARE * w.length;
  }
}

/** A resumed session's journal (an earlier turn ran in another extension instance): its user turns, typing and tool results. */
export function seedSource(c: SourceCorpus, entries: ReadonlyArray<unknown>): void {
  for (const entry of entries) {
    const e = entry as { type?: string; message?: { role?: string; toolName?: string; content?: unknown } };
    if (e?.type !== "message" || !e.message) continue;
    const { role, toolName, content } = e.message;
    if (role === "toolResult" && toolName === "done") continue;
    if (typeof content === "string") { if (role === "user") c.note(userWords(content)); continue; }
    if (!Array.isArray(content)) continue;
    for (const part of content as Array<{ type?: string; text?: unknown; name?: unknown; arguments?: unknown }>) {
      if (part?.type === "text" && typeof part.text === "string") {
        if (role === "user") c.note(userWords(part.text));
        else if (role === "toolResult") c.note(part.text);
      } else if (part?.type === "image" && (role === "user" || role === "toolResult")) {
        c.image();
      } else if (part?.type === "toolCall" && typeof part.name === "string") {
        for (const t of typedTexts(part.name, part.arguments)) c.typed(t);
      }
    }
  }
}

interface Asked { key: string; name: string; value: string; field: boolean; source: boolean }

export interface FieldCheckResult {
  refusal: string | null;
  log: Record<string, unknown> | null;
  sourceLog: Record<string, unknown> | null;
}

function fieldName(rid: string | null, label: string | null): string {
  const core = ridCore(rid);
  if (core.length) return core.join(" ");
  return toks(label).join(" ");
}

const phrase = (name: string) => (name ? `the ${name} field` : "this field");
const cap = (s: string) => s.replace(/^t/u, "T");

export class FieldCheck {
  private readonly refused = new Set<string>();
  private readonly sourceRefused = new Set<string>();
  private readonly taskAlnum: string;

  constructor(readonly task: string, private readonly checker: FieldChecker | null, private readonly timeoutMs = TIMEOUT_MS,
    private readonly corpus: SourceCorpus | null = null) {
    this.taskAlnum = alnum(task);
  }

  asked(check: TypedTaskCheck, name: string, args: Args, ui: Ui, sourceOn = false): { committed: number; asked: Asked[] } {
    const typed = isIrreversible(name, args, tapLabel("", args, ui)) ? check.typedFields() : [];
    const out = new Map<string, Asked>();
    for (const t of typed) {
      const key = t.rid ?? (t.label !== null ? `label:${t.label}` : "");
      const a = alnum(t.V);
      if (!a || this.taskAlnum.includes(a)) continue;
      const field = !this.refused.has(key);
      const source = sourceOn && !this.sourceRefused.has(key);
      if (!field && !source) continue;
      out.set(key, { key, name: fieldName(t.rid, t.label), value: t.V, field, source });
    }
    return { committed: typed.length, asked: [...out.values()] };
  }

  async check(check: TypedTaskCheck, name: string, args: Args, ui: Ui, secrets = false): Promise<FieldCheckResult> {
    if (secrets) return { refusal: null, log: null, sourceLog: null };
    const corpus = this.corpus;
    const { committed, asked: all } = this.asked(check, name, args, ui, !!corpus);
    if (!committed) return { refusal: null, log: null, sourceLog: null };
    const fieldAsked = all.filter((a) => a.field);
    const log: Record<string, unknown> = { judge: "field_check", mode: "on", committed, fields: fieldAsked.map((a) => a.name || "this") };
    const offered = corpus ? all.filter((a) => a.source) : [];
    const sourceAsked = corpus && !corpus.full ? offered.filter((a) => !corpus.has(a.value)) : [];
    const slog: Record<string, unknown> | null = corpus
      ? { judge: "source_check", mode: "on", committed, fields: sourceAsked.map((a) => a.name || "this"), read: offered.length - sourceAsked.length }
      : null;
    const done = (d: string, s: string, refusal: string | null = null, extra: Record<string, unknown> = {}, sextra: Record<string, unknown> = {}): FieldCheckResult =>
      ({ refusal, log: { ...log, ...extra, decision: d }, sourceLog: slog && { ...slog, ...sextra, decision: s } });
    const fieldPass = fieldAsked.length ? null : "pass";
    const sourcePass = corpus?.full ? "corpus_full" : sourceAsked.length ? null : "pass";
    if (!fieldAsked.length && !sourceAsked.length) return done("pass", sourcePass ?? "pass");
    if (!this.checker) return done(fieldPass ?? "no_checker", sourcePass ?? "no_checker");
    const task = this.task.trim().replace(/([^.!?])$/u, "$1.");
    const questions: Record<string, JevQuestion> = {};
    fieldAsked.forEach((a, i) => {
      const f = phrase(a.name);
      const lead = `The task is: ${task} The agent typed ${a.value} into ${f}.`;
      questions[`gives_${i}`] = { type: "noul", instructions: `${lead} Does the task state an exact text for ${f}?` };
      questions[`same_${i}`] = { type: "noul", instructions: `${lead} Is ${a.value} the text the task asks for in ${f}, allowing only a missing file extension that the app adds itself?` };
    });
    sourceAsked.forEach((a, i) => {
      questions[`copy_${i}`] = { type: "noul", instructions: `The task is: ${task} The agent typed ${a.value} into ${phrase(a.name)}. Does the task want this value copied from somewhere (a file, note, message or screen), rather than written, chosen or worked out by the agent?` };
    });
    const both = [...new Map([...fieldAsked, ...sourceAsked].map((a) => [a.key, a])).values()];
    const state = both.length === 1 ? { task: this.task, field: both[0]!.name || "this", typed: both[0]!.value }
      : { task: this.task, fields: both.map((a) => ({ field: a.name || "this", typed: a.value })) };
    const purpose = [fieldAsked.length ? "field_check" : "", sourceAsked.length ? "source_check" : ""].filter(Boolean).join("+");
    const ctl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let answers: Record<string, JevAnswer>;
    try {
      answers = await Promise.race([
        this.checker(purpose, { kind: "text", state }, questions, ctl.signal),
        new Promise<never>((_, reject) => { timer = setTimeout(() => { ctl.abort(); reject(new Error("timeout")); }, this.timeoutMs); }),
      ]);
    } catch (e) {
      const d = e instanceof Error && e.message === "timeout" ? "timeout" : "error";
      return done(fieldPass ?? d, sourcePass ?? d);
    } finally {
      clearTimeout(timer);
    }
    const p = (k: string) => (typeof answers[k]?.noul === "number" ? answers[k]!.noul! : null);
    const gives = fieldAsked.map((_, i) => p(`gives_${i}`));
    const same = fieldAsked.map((_, i) => p(`same_${i}`));
    const copy = sourceAsked.map((_, i) => p(`copy_${i}`));
    const bad = fieldAsked.filter((_, i) => gives[i] !== null && same[i] !== null && gives[i]! >= GIVES_MIN && same[i]! <= SAME_MAX);
    const badKeys = new Set(bad.map((a) => a.key));
    const copied = sourceAsked.filter((a, i) => copy[i] !== null && copy[i]! >= COPY_MIN && !badKeys.has(a.key));
    for (const a of bad) this.refused.add(a.key);
    for (const k of badKeys) this.sourceRefused.add(k);
    for (const a of copied) { this.sourceRefused.add(a.key); this.refused.add(a.key); }
    const fieldDecision = fieldPass ?? (bad.length ? "refuse"
      : gives.includes(null) || same.includes(null) ? "missing_answer" : "pass");
    const sourceDecision = sourcePass ?? (copied.length ? "refuse"
      : copy.includes(null) ? "missing_answer" : "pass");
    const parts: string[] = [];
    if (bad.length) {
      const lines = bad.map((a) => `${cap(phrase(a.name))} holds ${a.value}, which is not the text the task gives for it.`);
      parts.push(`${lines.join(" ")} Re-read the task, type the exact text it states for ${bad.length > 1 ? "these fields" : "this field"}, then try again.`);
    }
    if (copied.length) {
      const lines = copied.map((a) => `${cap(phrase(a.name))} holds ${a.value}, which is not in the task or on any screen you read this session.`);
      parts.push(copied.length > 1
        ? `${lines.join(" ")} If they should be copied, go back to where they are shown and copy them exactly; if you are meant to write them yourself, save again.`
        : `${lines[0]} If it should be copied, go back to where it is shown and copy it exactly; if you are meant to write it yourself, save again.`);
    }
    const refusal = parts.length ? `Not saved: ${parts.join(" ").replace(/^T/u, "t")}` : null;
    return done(fieldDecision, sourceDecision, refusal, { gives, same }, { copy });
  }
}
