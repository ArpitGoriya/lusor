interface RowReading {
  readonly words: readonly string[];
  readonly digits: string;
}

const MAX_EDITS = 2, EDIT_SHARE = 0.15;
const ICON_WORD = /^[a-z]{1,3}$/;

export function rowReading(texts: readonly string[]): RowReading {
  const words = texts.join(" ").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return { words, digits: words.join("").replace(/\D/g, "") };
}

const edits = (a: string, b: string): number => {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row.push(Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = row;
  }
  return prev[b.length]!;
};

const close = (a: readonly string[], b: readonly string[]) => {
  const s = a.join(""), t = b.join("");
  return !!s && !!t && edits(s, t) <= Math.min(MAX_EDITS, Math.floor(EDIT_SHARE * Math.max(s.length, t.length)));
};
const bare = (w: readonly string[]) => (w.length > 1 && ICON_WORD.test(w[0]!) ? w.slice(1) : null);

export function sameReading(a: RowReading, b: RowReading): boolean {
  if (a.digits !== b.digits) return false;
  const ba = bare(a.words), bb = bare(b.words);
  return close(a.words, b.words) || (!!ba && close(ba, b.words)) || (!!bb && close(a.words, bb)) || (!!ba && !!bb && close(ba, bb));
}
