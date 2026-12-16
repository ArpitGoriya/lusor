const VALUE_WORD = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|tmrw|yesterday|yest)[.,]?$/i;
const LABEL_WORD = /^\p{L}[\p{L}'’&-]*$/u;
const LABEL_MAX_WORDS = 3;

function fieldLabel(line: string): string | null {
  const t = line.trim();
  const c = /^([^:\d]{1,30}):\s+\S/.exec(t);
  if (c && c[1]!.trim() && c[1]!.trim().split(/\s+/).length <= 4) return c[1]!.trim();
  const w = t.split(/\s+/);
  let n = 0;
  while (n < w.length && LABEL_WORD.test(w[n]!) && !VALUE_WORD.test(w[n]!)) n++;
  if (n === 0 || n > LABEL_MAX_WORDS || n === w.length) return null;
  return /^[+\-−$€£¥]?\d/.test(w[n]!) || VALUE_WORD.test(w[n]!) ? w.slice(0, n).join(" ") : null;
}

interface FieldGapItem {
  pos: number; text: string; header?: string; skipped?: string; details?: string[]; details_incomplete?: true; page_unread?: true;
  identity_unproven?: true; wrong_page?: true; state?: "done" | "not done"; open_shot?: string; end_shot?: string;
}

const MIN_SIBLINGS = 3;
const MAX_NOTES = 10;

export function fieldGapNotes(items: readonly FieldGapItem[], paired: (pos: number) => readonly string[] | undefined = () => undefined): string[] {
  const groups = new Map<string, Array<{ it: FieldGapItem; labels: Set<string> }>>();
  const shown = new Map<string, string>();
  for (const it of items) {
    if (it.header !== undefined || it.skipped || !it.details?.length || it.details_incomplete || it.page_unread || it.identity_unproven || it.wrong_page) continue;
    const labels = new Set<string>();
    for (const l of [...it.details.map(fieldLabel), ...(paired(it.pos) ?? [])]) {
      const t = l?.trim();
      if (!t) continue;
      const k = t.toLowerCase();
      labels.add(k);
      if (!shown.has(k)) shown.set(k, t);
    }
    const g = it.state ?? "";
    groups.set(g, [...(groups.get(g) ?? []), { it, labels }]);
  }
  const notes: Array<{ pos: number; note: string }> = [];
  for (const [state, g] of groups) {
    if (g.length < MIN_SIBLINGS) continue;
    const counts = new Map<string, number>();
    for (const { labels } of g) for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
    for (const [l, n] of counts) {
      if (n === g.length || n < 2 || n * 2 <= g.length) continue;
      for (const { it, labels } of g) {
        if (labels.has(l)) continue;
        const link = it.end_shot ?? it.open_shot;
        notes.push({ pos: it.pos, note: `item ${it.pos} ${JSON.stringify(it.text.split(" | ")[0])} has no ${JSON.stringify(shown.get(l))} line: ${n} of ${g.length} opened${state ? ` ${state}` : ""} items show it (the app may have left it out of the screen reading); ${link ? `its page's screenshot: ${link}` : "no screenshot of its page was kept"}` });
      }
    }
  }
  const out = notes.sort((a, b) => a.pos - b.pos).map((x) => x.note);
  return out.length > MAX_NOTES ? [...out.slice(0, MAX_NOTES), `${out.length - MAX_NOTES} more notes like these: items lacking a field most of their siblings show`] : out;
}
