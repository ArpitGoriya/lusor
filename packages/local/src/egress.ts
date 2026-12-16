type SecretEntries = () => Iterable<readonly [string, string]>;
export type EgressShape = "message" | "messages" | "content" | "entry";
export type EgressKeep = (path: readonly string[]) => boolean;

export const EGRESS_FAILED = "[redacted: egress filter error]";
const EGRESS_DEPTH = "[REDACTED:depth]";

const MAX_DEPTH = 24;
/** A signature this long is a real cryptographic one (Anthropic, OpenAI reasoning items); shorter ones are field names. */
const REAL_SIGNATURE_MIN = 40;
const MESSAGE_ENVELOPE = new Set(["role", "toolCallId", "toolName", "stopReason", "api", "provider", "model", "responseId", "timestamp"]);
export const ENTRY_ENVELOPE = new Set(["id", "parentId", "timestamp", "type", "customType", "provider", "modelId", "thinkingLevel",
  "firstKeptEntryId", "tokensBefore", "targetId", "fromId", "display"]);

const isGap = (ch: string): boolean => /[\s\u200b-\u200d\u2060\ufeff]/.test(ch);

interface View {
  text: string;
  start: Int32Array;
  end: Int32Array;
}

const NAMED = new Map<string, string>(Object.entries({ amp: "&", AMP: "&", lt: "<", LT: "<", gt: ">", GT: ">", quot: '"', QUOT: '"', apos: "'", nbsp: "\u00a0" }));
const MAX_ENTITY = 31;

const hexVal = (c: number): number => (c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1);
const isAlnum = (c: number): boolean => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);

function canonical(s: string, decode: boolean): View {
  const n = s.length;
  const out: string[] = [];
  const start: number[] = [];
  const end: number[] = [];
  const push = (text: string, from: number, to: number): void => {
    for (let k = 0; k < text.length; k++) { out.push(text[k]); start.push(from); end.push(to); }
  };
  const pushDecoded = (text: string, from: number, to: number): void => {
    const kept = [...text].filter((c) => !isGap(c)).join("");
    if (kept) push(kept, from, to);
  };
  const pctByte = (k: number): number => {
    if (k + 3 > n || s.charCodeAt(k) !== 37) return -1;
    const h = hexVal(s.charCodeAt(k + 1));
    const l = hexVal(s.charCodeAt(k + 2));
    return h < 0 || l < 0 ? -1 : h * 16 + l;
  };
  let i = 0;
  while (i < n) {
    const ch = s[i];
    if (isGap(ch)) { i++; continue; }
    if (decode) {
      const code = s.charCodeAt(i);
      if (code === 92 && i + 1 < n) {
        const next = s[i + 1];
        if (next === "n" || next === "r" || next === "t" || next === "f" || next === "b") { i += 2; continue; }
        if (next === '"' || next === "\\" || next === "/" || next === "'") { push(next, i, i + 2); i += 2; continue; }
        if (next === "u" && i + 6 <= n) {
          const a = hexVal(s.charCodeAt(i + 2)), b = hexVal(s.charCodeAt(i + 3)), c = hexVal(s.charCodeAt(i + 4)), d = hexVal(s.charCodeAt(i + 5));
          if (a >= 0 && b >= 0 && c >= 0 && d >= 0) {
            const decoded = String.fromCharCode(((a * 16 + b) * 16 + c) * 16 + d);
            if (!isGap(decoded)) push(decoded, i, i + 6);
            i += 6;
            continue;
          }
        }
      } else if (code === 37) {
        const b0 = pctByte(i);
        const len = b0 < 0 ? 0 : b0 < 0x80 ? 1 : b0 >= 0xc2 && b0 <= 0xdf ? 2 : b0 >= 0xe0 && b0 <= 0xef ? 3 : b0 >= 0xf0 && b0 <= 0xf4 ? 4 : 0;
        if (len > 0) {
          let cp = len === 1 ? b0 : b0 & (0xff >> (len + 1));
          let ok = true;
          for (let k = 1; k < len && ok; k++) {
            const b = pctByte(i + 3 * k);
            if (b < 0x80 || b > 0xbf) ok = false;
            else cp = (cp << 6) | (b & 0x3f);
          }
          if (ok && ((len === 3 && (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff))) || (len === 4 && (cp < 0x10000 || cp > 0x10ffff)))) ok = false;
          if (ok) { pushDecoded(String.fromCodePoint(cp), i, i + 3 * len); i += 3 * len; continue; }
        }
      } else if (code === 38) {
        if (s.charCodeAt(i + 1) === 35) {
          let j = i + 2;
          const hex = s[j] === "x" || s[j] === "X";
          if (hex) j++;
          while (j < n && s.charCodeAt(j) === 48) j++;
          let cp = 0;
          let digits = 0;
          for (; j < n && digits <= 8; j++) {
            const v = hex ? hexVal(s.charCodeAt(j)) : s.charCodeAt(j) - 48;
            if (v < 0 || v > (hex ? 15 : 9)) break;
            cp = cp * (hex ? 16 : 10) + v;
            digits++;
          }
          if (s.charCodeAt(j) === 59 && digits > 0 && digits <= 8 && cp > 0 && cp <= 0x10ffff) {
            pushDecoded(String.fromCodePoint(cp), i, j + 1);
            i = j + 1;
            continue;
          }
        } else {
          let j = i + 1;
          const limit = Math.min(n, i + 1 + MAX_ENTITY);
          while (j < limit && isAlnum(s.charCodeAt(j))) j++;
          if (j < n && s.charCodeAt(j) === 59 && j > i + 1) {
            const text = NAMED.get(s.slice(i + 1, j));
            if (text !== undefined) { pushDecoded(text, i, j + 1); i = j + 1; continue; }
          }
        }
      }
    }
    push(ch, i, i + 1);
    i++;
  }
  return { text: out.join(""), start: Int32Array.from(start), end: Int32Array.from(end) };
}

const GRAM = 16;
const GRAM_BASE = 31;
const GRAM_TOP = ((): number => { let t = 1; for (let k = 1; k < GRAM; k++) t = Math.imul(t, GRAM_BASE) >>> 0; return t; })();

function gramHashes(text: string): number[] {
  const out: number[] = [];
  if (text.length < GRAM) return out;
  let h = 0;
  for (let i = 0; i < GRAM; i++) h = (Math.imul(h, GRAM_BASE) + text.charCodeAt(i)) >>> 0;
  out.push(h);
  for (let i = GRAM; i < text.length; i++) {
    h = (Math.imul((h - Math.imul(text.charCodeAt(i - GRAM), GRAM_TOP)) >>> 0, GRAM_BASE) + text.charCodeAt(i)) >>> 0;
    out.push(h);
  }
  return out;
}

interface Needle { text: string; id: string; grams: Set<number> | null }
interface Prepared { needles: Needle[]; markerFor: (id: string) => string }

export function createEgress(entries: SecretEntries) {
  const numbers = new Map<string, number>();
  const indexOfId = (id: string): number => {
    let n = numbers.get(id);
    if (n === undefined) { n = numbers.size + 1; numbers.set(id, n); }
    return n;
  };

  const gramCache = new Map<string, Set<number>>();
  function prepare(): Prepared | null {
    const seen = new Set<string>();
    const needles: Needle[] = [];
    for (const [value, id] of entries()) {
      if (typeof value !== "string" || value.length === 0) continue;
      const text = canonical(value, false).text;
      if (!text || seen.has(text)) continue;
      seen.add(text);
      let grams: Set<number> | null = null;
      if (text.length > GRAM) {
        grams = gramCache.get(text) ?? new Set(gramHashes(text));
        gramCache.set(text, grams);
      }
      needles.push({ text, id, grams });
    }
    for (const key of gramCache.keys()) if (!seen.has(key)) gramCache.delete(key);
    if (needles.length === 0) return null;
    needles.sort((a, b) => b.text.length - a.text.length);
    const occursIn = (marker: string): boolean => {
      const views = [canonical(marker, false).text, canonical(marker, true).text];
      return needles.some((nd) => views.some((v) => v.includes(nd.text)));
    };
    const used = new Set(needles.flatMap((nd) => [...nd.text]));
    let privateChar = "";
    for (let cp = 0xe000; cp <= 0xf8ff && !privateChar; cp++) if (!used.has(String.fromCharCode(cp))) privateChar = String.fromCharCode(cp);
    const forms: Array<(n: number) => string> = [
      (n) => `[REDACTED:${n}]`,
      (n) => `[redacted ${n}]`,
      (n) => `⟦${n}⟧`,
      () => `${privateChar}${privateChar}`,
    ];
    const memo = new Map<string, string>();
    const markerFor = (id: string): string => {
      const known = memo.get(id);
      if (known !== undefined) return known;
      const n = indexOfId(id);
      for (const form of forms) {
        const marker = form(n);
        if (marker.length > 0 && !occursIn(marker)) { memo.set(id, marker); return marker; }
      }
      throw new Error("no marker form is safe against the registered values");
    };
    return { needles, markerFor };
  }

  function findSpans(text: string, p: Prepared): Array<{ from: number; to: number; id: string; rank: number }> {
    const spans: Array<{ from: number; to: number; id: string; rank: number }> = [];
    for (const view of [canonical(text, false), canonical(text, true)]) {
      p.needles.forEach((nd, rank) => {
        let at = view.text.indexOf(nd.text);
        while (at !== -1) {
          spans.push({ from: view.start[at], to: view.end[at + nd.text.length - 1], id: nd.id, rank });
          at = view.text.indexOf(nd.text, at + 1);
        }
      });
      const gramNeedles = p.needles.flatMap(({ grams, text, id }, rank) => grams ? [{ grams, text, id, rank }] : []);
      if (gramNeedles.length > 0 && view.text.length >= GRAM) {
        const hashes = gramHashes(view.text);
        for (let i = 0; i < hashes.length; i++) {
          for (const { grams, text, id, rank } of gramNeedles) {
            if (!grams.has(hashes[i]) || !text.includes(view.text.slice(i, i + GRAM))) continue;
            spans.push({ from: view.start[i], to: view.end[i + GRAM - 1], id, rank });
          }
        }
      }
    }
    return spans;
  }

  function redact(text: string, p: Prepared): string {
    if (!text) return text;
    const spans = findSpans(text, p);
    if (spans.length === 0) return text;
    spans.sort((a, b) => a.from - b.from || b.to - a.to);
    let out = "";
    let cursor = 0;
    let curFrom = spans[0].from;
    let curTo = spans[0].to;
    let curRank = spans[0].rank;
    let curId = spans[0].id;
    const flush = () => {
      out += text.slice(cursor, curFrom) + p.markerFor(curId);
      cursor = curTo;
    };
    for (let k = 1; k < spans.length; k++) {
      const s = spans[k];
      if (s.from <= curTo) {
        if (s.to > curTo) curTo = s.to;
        if (s.rank < curRank) { curRank = s.rank; curId = s.id; }
      } else {
        flush();
        curFrom = s.from; curTo = s.to; curRank = s.rank; curId = s.id;
      }
    }
    flush();
    return out + text.slice(cursor);
  }

  function scrub(text: string): string {
    if (!text) return text;
    try {
      const p = prepare();
      return p ? redact(text, p) : text;
    } catch {
      return EGRESS_FAILED;
    }
  }

  /** Does `text` hold a registered value in any matched form? A failure counts as yes (the caller holds). */
  function hasSecret(text: string | null | undefined): boolean {
    if (!text) return false;
    try {
      const p = prepare();
      return p ? findSpans(text, p).length > 0 : false;
    } catch {
      return true;
    }
  }

  function scrubDeep<T>(value: T, shape?: EgressShape, keep?: EgressKeep, numbers?: EgressKeep, keys?: EgressKeep): T;
  function scrubDeep(value: unknown, shape?: EgressShape, keep?: EgressKeep, numbers?: EgressKeep, keys?: EgressKeep): unknown {
    const p = prepare();
    if (!p) return value;
    const memo = new WeakMap<object, unknown>();
    const DROP = Symbol("drop");
    const str = (s: string) => redact(s, p);
    const paths = Boolean(keep || numbers || keys);
    const numberIds = numbers ? new Map(p.needles.map((nd) => [nd.text, nd.id] as const)) : null;
    const walk = (v: unknown, depth: number, at: EgressShape | "block" | "other", path: readonly string[] = []): unknown => {
      if (typeof v === "string") return keep && keep(path) ? v : str(v);
      if ((typeof v === "number" || typeof v === "bigint") && numberIds && numbers?.(path) && !(keep && keep(path))) {
        const id = numberIds.get(String(v));
        return id === undefined ? v : p.markerFor(id);
      }
      if (v === null || typeof v !== "object") return v;
      if (depth > MAX_DEPTH) return EGRESS_DEPTH;
      if (memo.has(v)) return memo.get(v);
      if (Array.isArray(v)) {
        const out: unknown[] = [];
        memo.set(v, out);
        const child = at === "messages" ? "message" : at === "content" ? "block" : "other";
        for (const x of v) {
          const w = walk(x, depth + 1, child, paths ? [...path, "*"] : path);
          if (w !== DROP) out.push(w);
        }
        return out;
      }
      if (v instanceof Error) {
        const e = new Error(str(v.message));
        e.name = v.name;
        if (v.stack) e.stack = str(v.stack);
        memo.set(v, e);
        return e;
      }
      if (v instanceof Map) {
        const out = new Map<unknown, unknown>();
        memo.set(v, out);
        for (const [k, x] of v) out.set(k, walk(x, depth + 1, "other", paths ? [...path, String(k)] : path));
        return out;
      }
      if (v instanceof Set) {
        const out = new Set<unknown>();
        memo.set(v, out);
        for (const x of v) out.add(walk(x, depth + 1, "other", paths ? [...path, "*"] : path));
        return out;
      }
      if (ArrayBuffer.isView(v) || v instanceof ArrayBuffer || v instanceof Date || v instanceof RegExp) return v;
      const type = at === "block" && "type" in v ? v.type : undefined;
      if (at === "block") {
        if (type === "image") return v;
        if (type === "thinking" && "thinkingSignature" in v && typeof v.thinkingSignature === "string" && v.thinkingSignature.length >= REAL_SIGNATURE_MIN) {
          const fields = ["thinking" in v ? v.thinking : undefined, "text" in v ? v.text : undefined];
          const text = fields.filter((x) => typeof x === "string").join("\n");
          return findSpans(text, p).length === 0 ? v : DROP;
        }
      }
      const out: Record<string, unknown> = {};
      memo.set(v, out);
      for (const [k, x] of Object.entries(v)) {
        let exempt = false;
        let childAt: EgressShape | "block" | "other" = "other";
        if (at === "message") {
          exempt = MESSAGE_ENVELOPE.has(k);
          if (k === "content") childAt = "content";
        } else if (at === "block") {
          exempt = k === "type" || ((k === "id" || k === "name") && (type === "toolCall" || type === "toolUse"));
        } else if (at === "entry") {
          exempt = ENTRY_ENVELOPE.has(k);
          if (k === "message") childAt = "message";
          else if (k === "content") childAt = "content";
        }
        const childPath = paths ? [...path, k] : path;
        const scrubKey = keys !== undefined && keys(childPath) && !(keep && keep(childPath));
        const base = scrubKey ? str(k) : k;
        let name = base;
        for (let n = 2; scrubKey && Object.hasOwn(out, name); n++) name = `${base} ${n}`;
        out[name] = exempt && typeof x === "string" ? x : walk(x, depth + 1, childAt, childPath);
      }
      return out;
    };
    const top: EgressShape | "other" = shape ?? "other";
    const result = walk(value, 0, top);
    return result === DROP ? EGRESS_DEPTH : result;
  }

  function streamFilter() {
    let held = "";
    return {
      push(delta: string): string | null {
        try {
          if (prepare() === null && held === "") return delta;
        } catch {}
        held += delta;
        return null;
      },
      flush(): string {
        const rest = held;
        held = "";
        return rest ? scrub(rest) : "";
      },
    };
  }

  function project<T>(value: T): T;
  function project(value: unknown): unknown {
    try { return scrubDeep(value); } catch { return withheld(value); }
  }

  return { scrub, scrubDeep, hasSecret, streamFilter, project };
}

function withheld(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return EGRESS_FAILED;
  if (value === null || typeof value !== "object") return value;
  if (depth > MAX_DEPTH) return EGRESS_DEPTH;
  if (Array.isArray(value)) return value.map((x) => withheld(x, depth + 1));
  if (value instanceof Map) return new Map([...value].map(([k, x]) => [k, withheld(x, depth + 1)]));
  if (value instanceof Set) return new Set([...value].map((x) => withheld(x, depth + 1)));
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer || value instanceof Date || value instanceof RegExp) return value;
  return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, withheld(x, depth + 1)]));
}

export type Egress = ReturnType<typeof createEgress>;

const sessionEgress = new Map<string, Egress>();
export const registerSessionEgress = (sessionId: string, egress: Egress): void => { if (sessionId) sessionEgress.set(sessionId, egress); };
export const unregisterSessionEgress = (sessionId: string): void => { sessionEgress.delete(sessionId); };
export function egressForSession<T>(sessionId: string | undefined, value: T, numbers?: EgressKeep): T {
  const e = sessionId ? sessionEgress.get(sessionId) : undefined;
  return e ? e.scrubDeep(value, undefined, undefined, numbers) : value;
}
export function sessionStreamFilter(sessionId: string | undefined): { push(delta: string): string | null; flush(): string } {
  let inner: ReturnType<Egress["streamFilter"]> | undefined;
  let innerFor: Egress | undefined;
  const current = () => {
    const e = sessionId ? sessionEgress.get(sessionId) : undefined;
    if (e !== innerFor) { inner = e?.streamFilter(); innerFor = e; }
    return inner;
  };
  return { push: (delta) => { const f = current(); return f ? f.push(delta) : delta; }, flush: () => current()?.flush() ?? "" };
}
