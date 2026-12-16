export type ResumeMode = "continue" | "startOver" | "goto";
export const RESUME_MODES: readonly ResumeMode[] = ["continue", "startOver", "goto"];

export function isResumeMode(value: unknown): value is ResumeMode {
  return RESUME_MODES.some((mode) => mode === value);
}

/** A row of a crawled list, by its place from the list's proven top and the rows around it. */
export interface RowHandle {
  /** The list page's address, `app://settings`. */
  list: string;
  /** 1-based place from the list's proven top. */
  at: number;
  /** Slug of the nearest row above with another name; null at the list's top. */
  after: string | null;
  /** Slug of the nearest row below with another name; null at the proven end or where none was seen yet. */
  before: string | null;
  /** Place in a run of rows of one name, when the row has a twin next to it. */
  nth?: number;
}

export interface ResumeMark { at: number; mode: ResumeMode; when: string; proof: string }

export const CONTINUE_UNPROVEN = "continue_unproven";
export const HANDLE_NOT_FOUND = "handle_not_found";

const percent = (ch: string): string => `%${ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`;

export function addressPart(label: string): string {
  return label.normalize("NFKC").replace(/[-_\s]+/gu, " ").trim().toLowerCase().replace(/ /gu, "-")
    .replace(/[/?#%~]/gu, percent);
}

export const rowSlug = (name: string): string => addressPart(name).replace(/[()]/gu, percent);

export function formatHandle(h: RowHandle): string {
  return `${h.list.replace(/\/+$/u, "")}~at(${h.at})after(${h.after ?? ""})before(${h.before ?? ""})${h.nth ? `nth(${h.nth})` : ""}`;
}

const HANDLE = /^(app:\/\/[^~\s]+?)\/*~at\((\d{1,6})\)after\(([^()\s]*)\)before\(([^()\s]*)\)(?:nth\((\d{1,6})\))?$/u;

export function parseHandle(text: string): RowHandle | null {
  const m = HANDLE.exec(text.trim());
  if (!m) return null;
  const at = Number(m[2]), nth = m[5] === undefined ? undefined : Number(m[5]);
  if (at < 1 || nth === 0) return null;
  return { list: m[1]!, at, after: m[3] || null, before: m[4] || null, ...(nth ? { nth } : {}) };
}

/** The handle of row `i` (0-based) of a list whose rows, in order from its proven top, are `names`. */
export function handleAt(list: string, names: readonly string[], i: number): RowHandle {
  const slugs = names.map(rowSlug), own = slugs[i] ?? "";
  let up = i - 1;
  while (up >= 0 && slugs[up] === own) up--;
  let down = i + 1;
  while (down < slugs.length && slugs[down] === own) down++;
  const run = down - up - 1;
  return { list, at: i + 1, after: up >= 0 ? slugs[up]! : null, before: down < slugs.length ? slugs[down]! : null, ...(run > 1 ? { nth: i - up } : {}) };
}

/** Whether row `i` of `names` is the row `h` names: the same row above it, the same place in its run, and the same row below it
 *  where both sides have seen one. */
export function handleFits(names: readonly string[], i: number, h: RowHandle): boolean {
  if (i < 0 || i >= names.length) return false;
  const c = handleAt(h.list, names, i);
  return c.after === h.after && (c.nth ?? 1) === (h.nth ?? 1) && (c.before === null || h.before === null || c.before === h.before);
}

/** Every 0-based start in `map` where `screen`, in order, matches the map's rows: each row both hold the same, at least one held. */
export function windowStarts(map: readonly string[], screen: readonly string[]): number[] {
  const starts: number[] = [];
  if (!screen.length) return starts;
  for (let s = 0; s < map.length; s++) {
    let k = 0;
    while (k < screen.length && s + k < map.length && map[s + k] === screen[k]) k++;
    if (k === screen.length || s + k === map.length) starts.push(s);
  }
  return starts;
}
