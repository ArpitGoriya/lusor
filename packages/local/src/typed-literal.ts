const PHONE = /^\+?\d{5,}$/;
const CODE = /^\d{4,8}$/;
const MESSAGE_CODE = /(?<![\dA-Za-z])\d{4,8}(?![\dA-Za-z])/g;
const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;
const EXTENSION = /\.[a-zA-Z][a-zA-Z0-9]{0,4}$/;
const FILENAME_RATIO = 0.85;
const MAX_TYPED_CHARS = 256;
const MAX_TASK_SCAN_CHARS = 500_000;
const MAX_SIMILARITY_CHARS = 1_024;
const ENCLOSING = new Set(".,;:!?()[]{}\"'");
const TOKEN_BREAK = /[\s<>]/;

function stripEnclosing(token: string): string {
  let start = 0;
  let end = token.length;
  while (start < end && ENCLOSING.has(token[start]!)) start++;
  while (end > start && ENCLOSING.has(token[end - 1]!)) end--;
  return token.slice(start, end);
}

function tokens(s: string): string[] {
  return (s.match(/[^\s<>]+/g) ?? []).map(stripEnclosing).filter(Boolean);
}

function taskScan(task: string): string {
  if (task.length <= MAX_TASK_SCAN_CHARS) return task;
  if (TOKEN_BREAK.test(task[MAX_TASK_SCAN_CHARS]!)) return task.slice(0, MAX_TASK_SCAN_CHARS);
  let end = MAX_TASK_SCAN_CHARS;
  while (end > 0 && !TOKEN_BREAK.test(task[end - 1]!)) end--;
  return task.slice(0, end);
}

function extension(s: string): string {
  return EXTENSION.exec(s)?.[0] ?? "";
}

export function similarityRatio(aStr: string, bStr: string): number {
  if (aStr.length > MAX_SIMILARITY_CHARS || bStr.length > MAX_SIMILARITY_CHARS) return 0;
  const a = Array.from(aStr);
  const b = Array.from(bStr);
  const total = a.length + b.length;
  if (total === 0) return 1;
  const b2j = new Map<string, number[]>();
  b.forEach((ch, j) => { const list = b2j.get(ch); if (list) list.push(j); else b2j.set(ch, [j]); });
  const longest = (alo: number, ahi: number, blo: number, bhi: number): [number, number, number] => {
    let besti = alo, bestj = blo, bestsize = 0;
    let j2len = new Map<number, number>();
    for (let i = alo; i < ahi; i++) {
      const next = new Map<number, number>();
      for (const j of b2j.get(a[i]!) ?? []) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) ?? 0) + 1;
        next.set(j, k);
        if (k > bestsize) { besti = i - k + 1; bestj = j - k + 1; bestsize = k; }
      }
      j2len = next;
    }
    return [besti, bestj, bestsize];
  };
  let matched = 0;
  const queue: Array<[number, number, number, number]> = [[0, a.length, 0, b.length]];
  while (queue.length) {
    const [alo, ahi, blo, bhi] = queue.pop()!;
    const [i, j, k] = longest(alo, ahi, blo, bhi);
    if (k === 0) continue;
    matched += k;
    if (alo < i && blo < j) queue.push([alo, i, blo, j]);
    if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
  }
  return (2 * matched) / total;
}

function phoneTier(typed: string, literal: string): 0 | 1 | 2 {
  const tPlus = typed.startsWith("+");
  const lPlus = literal.startsWith("+");
  const td = tPlus ? typed.slice(1) : typed;
  const ld = lPlus ? literal.slice(1) : literal;
  if (td.length !== ld.length) return 0;
  if (tPlus !== lPlus) return td === ld ? 1 : 0;
  let diff = 0;
  for (let i = 0; i < td.length && diff < 2; i++) if (td[i] !== ld[i]) diff++;
  return diff === 1 ? 2 : 0;
}

function closestPhone(typed: string, phones: readonly string[]): string | undefined {
  for (const tier of [1, 2] as const) {
    const hits = phones.filter((p) => phoneTier(typed, p) === tier);
    if (hits.length) return hits.length === 1 ? hits[0] : undefined;
  }
  return undefined;
}

interface LiteralNearMiss { typed: string; literal: string }

function literalNearMisses(typedText: string, task: string): LiteralNearMiss[] {
  if (!typedText || !task || typedText.length > MAX_TYPED_CHARS) return [];
  const scan = taskScan(task);
  const taskTokens = tokens(scan);
  const quoted = [...scan.matchAll(/(?<!\w)"([^"\n]+)"/g), ...scan.matchAll(/(?<!\w)'([^'\n]+)'/g)].map((m) => m[1]!);
  const exact = new Set([...taskTokens, ...quoted]);
  const phones = [...new Set(taskTokens.filter((t) => PHONE.test(t)))];
  const files = [...new Set([...taskTokens, ...quoted])].filter((t) => extension(t));
  const typed = [...new Set([stripEnclosing(typedText.trim()), ...tokens(typedText)])].filter(Boolean);
  const out: LiteralNearMiss[] = [];
  for (const t of typed) {
    if (exact.has(t)) continue;
    let literal: string | undefined;
    if (PHONE.test(t)) literal = closestPhone(t, phones);
    const ext = extension(t);
    if (!literal && ext) {
      let best = 0;
      const tCodePoints = Array.from(t).length;
      for (const f of files) {
        if (extension(f) !== ext) continue;
        if (f.length > MAX_SIMILARITY_CHARS) continue;
        const fCodePoints = Array.from(f).length;
        if ((2 * Math.min(tCodePoints, fCodePoints)) / (tCodePoints + fCodePoints) < FILENAME_RATIO) continue;
        const r = similarityRatio(t, f);
        if (r >= FILENAME_RATIO && r > best) { best = r; literal = f; }
      }
    }
    if (literal && !out.some((m) => m.typed === t && m.literal === literal)) out.push({ typed: t, literal });
  }
  return out;
}

function oneEditApart(a: string, b: string): boolean {
  if (a.length === b.length) {
    const diff = [...a].flatMap((c, i) => (c === b[i] ? [] : [i]));
    if (diff.length === 1) return true;
    const [i, j] = diff;
    return diff.length === 2 && j === i! + 1 && a[i!] === b[j] && a[j] === b[i!];
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  if (long.length - short.length !== 1) return false;
  let i = 0;
  while (i < short.length && long[i] === short[i]) i++;
  return long.slice(i + 1) === short.slice(i);
}

export function codeNearMissNote(typedText: string, recentMessages: readonly string[]): string {
  const typed = typedText.trim();
  if (!CODE.test(typed)) return "";
  const codes = new Set(recentMessages.flatMap((m) => m.replace(LINK, " ").match(MESSAGE_CODE) ?? []));
  if (codes.has(typed)) return "";
  const near = [...codes].filter((c) => oneEditApart(typed, c));
  return near.length === 1 ? `You typed ${typed}; a recent message has ${near[0]}. Correct it if that's a mistake.` : "";
}

export function literalNearMissNote(typedText: string, task: string): string {
  return literalNearMisses(typedText, task)
    .map((m) => `You typed ${m.typed}; the task says ${m.literal}. Correct it if that's a mistake.`)
    .join(" ");
}
