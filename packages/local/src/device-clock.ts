import type { DeviceClock } from "@lusor/format";

export const DEVICE_CLOCK_TIMEOUT_MS = 2_000;

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseDeviceClock(c: unknown): DeviceClock | undefined {
  if (!c || typeof c !== "object") return undefined;
  if (!("epoch_ms" in c) || typeof c.epoch_ms !== "number" || !Number.isFinite(c.epoch_ms)) return undefined;
  if (!("local" in c) || typeof c.local !== "string" || !LOCAL.test(c.local)) return undefined;
  if (!("tz" in c) || typeof c.tz !== "string" || !c.tz) return undefined;
  if (!("utc_offset_minutes" in c) || typeof c.utc_offset_minutes !== "number" || !Number.isInteger(c.utc_offset_minutes)) return undefined;
  return {
    epoch_ms: c.epoch_ms,
    local: c.local,
    tz: c.tz,
    utc_offset_minutes: c.utc_offset_minutes,
    ...("approximate" in c && c.approximate === true ? { approximate: true } : {}),
  };
}

function deviceClockLine(c: DeviceClock, task: string): string {
  const match = LOCAL.exec(c.local);
  if (!match) throw new TypeError("Invalid local device clock");
  const [, y, mo, d, h, mi] = match;
  const today = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
  const weekday = WEEKDAYS[today.getUTCDay()];
  const off = Math.abs(c.utc_offset_minutes);
  const offset = `UTC${c.utc_offset_minutes < 0 ? "−" : "+"}${String(Math.floor(off / 60)).padStart(2, "0")}:${String(off % 60).padStart(2, "0")}`;
  return `Device clock: ${weekday} ${y}-${mo}-${d} ${h}:${mi} (${c.tz}, ${offset})` +
    (c.approximate ? " (approximate: phone time zone, computer clock)" : "") + taskDatesSentence(task, today);
}

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const QUALIFIERS = new Set(["last", "this", "next", "past", "coming", "previous", "following", "upcoming", "every", "each"]);
const QUOTED = /(^|[\s(\[{:,;])(?:'[^'\n]*'|"[^"\n]*"|‘[^’\n]*’|“[^”\n]*”)/g;

const FORWARD = /\b(?:due|deadlines?|schedul(?:e|ed|ing)|upcoming|remind(?:er|ers)?|set|will)\b/i;
const PAST = /\b(?:complete[ds]?|did|done|finish(?:ed|es)?|was|were|last|had|ago|yesterday|planned|what (?:i|did))\b/i;
const NEGATION = /\b(?:not|except|instead of|other than|rather than)\b|n't\b/i;
const NEAR_WORDS = 4;
const CLAUSE_END = /[.!?;](?=\s|$)|\n/g;
const LEADING_EXCLUSION = /^\s*(?:not|except for|except|instead of|other than|rather than)\s+(?:the\s+)?(?:coming|next|this|that|upcoming|following)\s+(?:[a-z]+\s+)?(?:one|week|day|date|weekday|month|year|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b(?=\s*(?:[.!?,;:]|$)|[ \t]*[\r\n]|\s+(?:though|however|instead|either|anyway|please|actually|yet)\b)/i;

function bareWeekdayDate(task: string, today: Date): { name: string; date: string } | undefined {
  const text = task.replace(QUOTED, "$1 ");
  const mentions = [...text.matchAll(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(s?)\b/gi)];
  if (mentions.length !== 1) return undefined;
  const [m] = mentions;
  const head = text.slice(0, m.index);
  const tail = text.slice(m.index + m[0].length);
  const cut = tail.search(CLAUSE_END);
  const beforeText = head.slice(Math.max(0, ...[...head.matchAll(CLAUSE_END)].map((b) => b.index + b[0].length)));
  const afterText = cut < 0 ? tail : tail.slice(0, cut);
  if (cut >= 0 && LEADING_EXCLUSION.test(tail.slice(cut + 1))) return undefined;
  const clause = `${beforeText}${m[0]}${afterText}`;
  if (!FORWARD.test(clause) || PAST.test(`${head}${m[0]}${afterText}`)) return undefined;
  const before = /([a-z]+)\W*$/i.exec(beforeText)?.[1]?.toLowerCase();
  if (m[2] || (before && QUALIFIERS.has(before)) || /^\s+(?:after next|(?:of )?(?:next|last|this) week)\b/i.test(afterText)) return undefined;
  const near = [...beforeText.split(/\s+/).filter(Boolean).slice(-NEAR_WORDS), ...afterText.split(/\s+/).filter(Boolean).slice(0, NEAR_WORDS)].join(" ");
  if (NEGATION.test(near)) return undefined;
  const day = DAY_NAMES.indexOf(m[1].toLowerCase());
  const date = new Date(today.getTime() + (((day - today.getUTCDay() + 6) % 7) + 1) * 86_400_000);
  return { name: m[1], date: `${WEEKDAYS[day]} ${date.toISOString().slice(0, 10)}` };
}

function taskDatesSentence(task: string, today: Date): string {
  const resolved = bareWeekdayDate(task, today);
  return resolved ? ` If "${resolved.name}" in this task means the coming one, it is ${resolved.date}.` : "";
}

export class DeviceClockRead {
  value: DeviceClock | undefined;
  readAtMs: number | undefined;
  private pending: Promise<void> | undefined;
  private lineShown = false;

  start(read: (signal: AbortSignal) => Promise<unknown>, timeoutMs = DEVICE_CLOCK_TIMEOUT_MS): void {
    if (this.pending) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<void>((resolve) => {
      timer = setTimeout(() => { controller.abort(new Error(`device_clock timed out after ${timeoutMs}ms`)); resolve(); }, timeoutMs);
    });
    const answered = (async () => {
      try {
        const clock = parseDeviceClock(await read(controller.signal));
        if (clock && !controller.signal.aborted) {
          this.value = clock;
          this.readAtMs = Date.now();
        }
      } catch {
      }
    })();
    this.pending = Promise.race([answered, timedOut]).finally(() => clearTimeout(timer));
  }

  ready(): Promise<void> {
    return this.pending ?? Promise.resolve();
  }

  takeLine(task = ""): string | undefined {
    if (this.lineShown || !this.value) return undefined;
    this.lineShown = true;
    return deviceClockLine(this.value, task);
  }
}
