import { similarityRatio } from "./typed-literal.js";

const SCREEN_READS = 50;
const READ_TOKENS = 500;
const TYPED_TOKENS = 10_000;
const GIVEN_TOKENS = 2000;
const MAX_SCAN_CHARS = 500_000;
const MAX_TYPED_CHARS = 256;
const MIN_LEN = 8;
const RUN = /[A-Za-z0-9]+/g;
const LETTER = /[A-Za-z]/;
const DIGIT = /\d/;

function shapeTokens(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(RUN)) {
    if (m.index > MAX_SCAN_CHARS) break;
    const t = m[0];
    if (t.length >= MIN_LEN && LETTER.test(t) && DIGIT.test(t)) out.push(t);
  }
  return out;
}

class Recent {
  private readonly m = new Map<string, true>();
  constructor(private readonly cap: number) {}
  has(t: string): boolean { return this.m.has(t); }
  add(t: string): void {
    this.m.delete(t);
    this.m.set(t, true);
    if (this.m.size > this.cap) this.m.delete(this.m.keys().next().value!);
  }
  values(): IterableIterator<string> { return this.m.keys(); }
  clear(): void { this.m.clear(); }
}

export const SCREEN_FOLLOWS = "The device's current screen, read just now, is below; continue from it.\n";

export function userWords(text: string): string { return text.split(SCREEN_FOLLOWS)[0] ?? ""; }

export function elementLabel(bounds: { left: number; top: number; right: number; bottom: number } | null | undefined): string {
  return bounds ? `the element at [${bounds.left},${bounds.top}][${bounds.right},${bounds.bottom}]` : "an element";
}

function readAge(age: number): string {
  return age === 0 ? "the latest read" : `${age} read${age === 1 ? "" : "s"} ago`;
}

interface ScreenNode { label: string; texts: readonly string[] }

export class TypedProvenance {
  private readonly given = new Recent(GIVEN_TOKENS);
  private readonly reads: Array<Map<string, string>> = [];
  private readonly typed = new Set<string>();
  private off = false;

  noteGiven(text: string): void { for (const t of shapeTokens(text)) this.given.add(t); }
  noteScreen(nodes: readonly ScreenNode[]): void {
    const read = new Map<string, string>();
    for (const n of nodes) {
      for (const t of shapeTokens(n.texts.join("\n"))) {
        if (read.size >= READ_TOKENS) break;
        if (!this.typed.has(t) && !read.has(t)) read.set(t, n.label);
      }
    }
    this.reads.push(read);
    if (this.reads.length > SCREEN_READS) this.reads.shift();
  }
  noteTyped(text: string): void {
    for (const t of shapeTokens(text)) {
      if (this.typed.has(t)) continue;
      if (this.typed.size >= TYPED_TOKENS) { this.off = true; return; }
      this.typed.add(t);
    }
  }

  clear(): void { this.given.clear(); this.reads.length = 0; this.typed.clear(); this.off = false; }

  misses(typedText: string): { count: number; places: string[]; task: boolean } | null {
    if (this.off || !typedText || typedText.length > MAX_TYPED_CHARS) return null;
    const pool = new Map<string, { label: string; age: number } | null>();
    for (const t of this.given.values()) pool.set(t, null);
    for (const [i, r] of this.reads.entries()) for (const [t, label] of r) pool.set(t, { label, age: this.reads.length - 1 - i });
    let count = 0;
    const at = new Map<string, number>();
    let task = false;
    for (const t of new Set(shapeTokens(typedText))) {
      if (pool.has(t)) continue;
      const near = [...pool.keys()].filter((s) => s.length >= 0.7 * t.length && s.length <= 1.3 * t.length);
      if (!near.length) continue;
      count++;
      const closest = near.map((s) => ({ s, r: similarityRatio(t, s) })).sort((a, b) => b.r - a.r);
      for (const { s } of closest) {
        const seen = pool.get(s);
        if (seen == null) task = true;
        else if (at.has(seen.label)) at.set(seen.label, Math.min(at.get(seen.label)!, seen.age));
        else if (at.size < 3) at.set(seen.label, seen.age);
      }
    }
    const places = [...at].map(([label, age]) => `${label} (${readAge(age)})`);
    return count ? { count, places, task } : null;
  }

  note(typedText: string, into: string): string {
    const m = this.misses(typedText);
    if (!m) return "";
    const where = [
      ...(m.places.length ? [`shown in ${m.places.join(", ")}`] : []),
      ...(m.task ? ["given in the task text"] : []),
    ].join(" and ");
    const what = m.count === 1 ? "The code-like value" : `${m.count} code-like values`;
    return `${what} typed into ${into} ${m.count === 1 ? "appears" : "appear"} in no recent screen read or the task; values of the same shape were ${where}.`;
  }
}

/** The texts a call types: `type`'s text, a chain's type steps' texts (never the progress note or other arguments). */
export function typedTexts(toolName: string, input: unknown): string[] {
  const a = input as { text?: unknown; steps?: unknown } | null;
  if (!a || typeof a !== "object") return [];
  if (toolName === "type") return typeof a.text === "string" ? [a.text] : [];
  if (toolName !== "chain" || !Array.isArray(a.steps)) return [];
  return a.steps.flatMap((s: { verb?: unknown; params?: { text?: unknown } } | null) =>
    s && s.verb === "type" && typeof s.params?.text === "string" ? [s.params.text] : []);
}

/** A resumed session's journal: the user's own words and the typed text (its screen reads are not in it: the window starts empty). */
export function seedProvenance(p: TypedProvenance, entries: ReadonlyArray<unknown>): void {
  for (const entry of entries) {
    const e = entry as { type?: string; message?: { role?: string; toolName?: string; content?: unknown } };
    if (e?.type !== "message" || !e.message) continue;
    const { role, content } = e.message;
    if (typeof content === "string") { if (role === "user") p.noteGiven(userWords(content)); continue; }
    if (!Array.isArray(content)) continue;
    for (const part of content as Array<{ type?: string; text?: unknown; name?: unknown; arguments?: unknown }>) {
      if (part?.type === "text" && typeof part.text === "string") {
        if (role === "user") p.noteGiven(userWords(part.text));
      } else if (part?.type === "toolCall" && typeof part.name === "string") {
        for (const t of typedTexts(part.name, part.arguments)) p.noteTyped(t);
      }
    }
  }
}
