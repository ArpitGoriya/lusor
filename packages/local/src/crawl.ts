import { RE2JS } from "re2js";
import { walkIosList, WALK_SWITCH_SKIP, type IosRead, type IosWalkIo, type IosWalkOpts, type IosWalkResult, type WalkFrom } from "./crawl-walk.js";
import { Guard } from "typebox/guard";
import { addressPart, formatHandle, handleAt, parseHandle, isResumeMode, type ResumeMark, type ResumeMode, type RowHandle } from "./row-handle.js";
import type { JevImage } from "./checker.js";
import { IOS_ACTION_ROW, rootLabel } from "./ios-rows.js";
import { ANDROID_ROW_HAZARDS } from "./crawl-android-walk.js";
import { InterruptionStop, interruptionIo } from "./interruption.js";

export const CRAWL_LIMIT_DEFAULT = 10;
const CRAWL_DEPTH_DEFAULT = 2;
export const CRAWL_DEPTH_MAX = 2;
const CRAWL_PATH_PATTERN_MAX_CHARS = 256;
const CRAWL_PATHS_MAX_CHARS = 1_024;
const CRAWL_PATHS_PROGRAM_MAX = 1_000;
const CRAWL_PATH_MATCH_MAX = 256;
const CRAWL_PATHS_SOURCE_SIZE_MAX = 64_000;

function pathPatternWeight(pattern: string): number {
  let groups = 1, atoms = 0;
  for (const m of pattern.matchAll(/\{(\d+)(?:,(\d*))?\}/g)) {
    const count = Math.max(Number(m[1]), Number(m[2] || 0), 1);
    const last = pattern[m.index - 1], afterQuote = last === "E" && pattern[m.index - 2] === "\\";
    if (afterQuote || (last !== undefined && ")}*+?".includes(last))) groups *= count;
    else atoms += count;
  }
  return (pattern.length + atoms) * groups;
}
const CRAWL_DOCUMENT_MAX_BYTES = 60 * 1024;

/** A crawl that resumes an earlier one (`continues`) from `handle`: the earlier crawl's rows of that list, how many of them from
 *  the top it handled (`done`), its tab when the list is a tab's, and where it stopped (its last list frame kept under `frame`). */
interface CrawlResume {
  mode: ResumeMode; handle: RowHandle; continues: string; rows: string[]; done?: number; tab?: string;
  stop?: { window: { at: number; rows: string[] }; frame: string; app: string };
}

export interface CrawlSpec {
  url: string; limit: number; maxDiscoveryDepth: number; haltOnInterruption: boolean; freshLaunch?: boolean;
  includePaths?: readonly RE2JS[]; excludePaths?: readonly RE2JS[];
  resume?: CrawlResume;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(Guard.IsString);
}

function asResume(v: unknown): CrawlResume | undefined {
  if (v === undefined) return undefined;
  const r = Guard.IsObjectNotArray(v) ? v : undefined;
  const handle = typeof r?.handle === "string" ? parseHandle(r.handle) : null;
  if (!r || !handle || !isResumeMode(r.mode) || typeof r.continues !== "string" || !r.continues || !isStringArray(r.rows)
    || (r.tab !== undefined && typeof r.tab !== "string")
    || (r.done !== undefined && (typeof r.done !== "number" || !Number.isInteger(r.done) || r.done < 0))) {
    throw new CrawlSpecError("the crawl's resume is not a mode, a row handle, the crawl it continues and that crawl's rows");
  }
  const resume: CrawlResume = { mode: r.mode, handle, continues: r.continues, rows: r.rows };
  if (r.done !== undefined) resume.done = r.done;
  if (r.tab) resume.tab = r.tab;
  if (r.stop !== undefined) {
    const stop = r.stop;
    if (!Guard.IsObject(stop) || !Guard.IsObject(stop.window) || typeof stop.window.at !== "number" || !Number.isInteger(stop.window.at)
      || !isStringArray(stop.window.rows) || typeof stop.frame !== "string" || typeof stop.app !== "string") {
      throw new CrawlSpecError("the crawl's resume stop point is malformed");
    }
    resume.stop = { window: { at: stop.window.at, rows: stop.window.rows }, frame: stop.frame, app: stop.app };
  }
  return resume;
}

class CrawlSpecError extends Error {}

export function asCrawlSpec(value: unknown): CrawlSpec | null {
  if (!Guard.IsObjectNotArray(value)) return null;
  const c = value.crawl;
  if (c === undefined || c === null) return null;
  if (!Guard.IsObjectNotArray(c)) throw new CrawlSpecError("the crawl spec is not an object");
  const url = typeof value.url === "string" ? value.url : "";
  if (!url) throw new CrawlSpecError("the crawl spec names no address");
  const formats = value.formats ?? ["markdown"];
  if (!Array.isArray(formats) || formats.length === 0 || formats.some((f) => f !== "markdown")) {
    throw new CrawlSpecError(`a crawl reads markdown only, not ${JSON.stringify(formats)}`);
  }
  const whole = (v: unknown, name: string, min: number, max: number | undefined, dflt: number): number => {
    if (v === undefined) return dflt;
    if (typeof v !== "number" || !Number.isSafeInteger(v) || v < min || (max !== undefined && v > max)) {
      throw new CrawlSpecError(`the crawl's ${name} must be a whole number ${max === undefined ? `of at least ${min}` : `from ${min} to ${max}`}`);
    }
    return v;
  };
  if (c.haltOnInterruption !== undefined && typeof c.haltOnInterruption !== "boolean") throw new CrawlSpecError("the crawl's haltOnInterruption must be true or false");
  if (c.dismissPopups !== undefined && typeof c.dismissPopups !== "boolean") throw new CrawlSpecError("the crawl's dismissPopups must be true or false");
  if (value.freshLaunch !== undefined && typeof value.freshLaunch !== "boolean") throw new CrawlSpecError("the crawl's freshLaunch must be true or false");
  const sources = (v: unknown, name: string): string[] | undefined => {
    if (v === undefined) return undefined;
    if (!isStringArray(v)) throw new CrawlSpecError(`the crawl's ${name} must be a list of regular expressions`);
    if (v.some((p) => p.length > CRAWL_PATH_PATTERN_MAX_CHARS)) {
      throw new CrawlSpecError(`the crawl's ${name} holds a pattern over ${CRAWL_PATH_PATTERN_MAX_CHARS} characters`);
    }
    return v;
  };
  const includeSources = sources(c.includePaths, "includePaths"), excludeSources = sources(c.excludePaths, "excludePaths");
  const chars = [...(includeSources ?? []), ...(excludeSources ?? [])].reduce((n, p) => n + p.length, 0);
  if (chars > CRAWL_PATHS_MAX_CHARS) {
    throw new CrawlSpecError(`the crawl's includePaths and excludePaths hold ${chars} characters together, over the ${CRAWL_PATHS_MAX_CHARS} crawl takes`);
  }
  const size = [...(includeSources ?? []), ...(excludeSources ?? [])].reduce((n, p) => n + pathPatternWeight(p), 0);
  if (size > CRAWL_PATHS_SOURCE_SIZE_MAX) {
    throw new CrawlSpecError(`the crawl's includePaths and excludePaths repeat counts that can expand them to about ${size} RE2 instructions together, over the ${CRAWL_PATHS_SOURCE_SIZE_MAX} crawl takes before it compiles them`);
  }
  let program = 0;
  const compile = (v: string[] | undefined, name: string): RE2JS[] | undefined => v?.map((p) => {
    let re: RE2JS;
    try {
      re = RE2JS.compile(p);
    } catch (error) {
      throw new CrawlSpecError(`the crawl's ${name} holds ${JSON.stringify(p)}, which is not an RE2 regular expression (${error instanceof Error ? error.message : String(error)})`);
    }
    program += re.re2().prog.inst.length;
    if (program > CRAWL_PATHS_PROGRAM_MAX) {
      throw new CrawlSpecError(`the crawl's includePaths and excludePaths compile to at least ${program} RE2 instructions together, over the ${CRAWL_PATHS_PROGRAM_MAX} crawl takes`);
    }
    return re;
  });
  const includePaths = compile(includeSources, "includePaths"), excludePaths = compile(excludeSources, "excludePaths");
  const resume = asResume(c.resume);
  return {
    url,
    limit: whole(c.limit, "limit", 1, undefined, CRAWL_LIMIT_DEFAULT),
    maxDiscoveryDepth: whole(c.maxDiscoveryDepth, "maxDiscoveryDepth", 0, CRAWL_DEPTH_MAX, CRAWL_DEPTH_DEFAULT),
    haltOnInterruption: c.haltOnInterruption === undefined ? c.dismissPopups === false : c.haltOnInterruption,
    ...(value.freshLaunch === true ? { freshLaunch: true } : {}),
    ...(includePaths ? { includePaths } : {}),
    ...(excludePaths ? { excludePaths } : {}),
    ...(resume ? { resume } : {}),
  };
}

export function pathAllowed(spec: Pick<CrawlSpec, "includePaths" | "excludePaths">, url: string): boolean {
  const path = url.replace(/^app:\/\/[^/]*/iu, "").slice(0, CRAWL_PATH_MATCH_MAX);
  const hit = (p: RE2JS) => p.matcher(path).find();
  return !spec.excludePaths?.some(hit) && (!spec.includePaths?.length || spec.includePaths.some(hit));
}

export { addressPart };

export function childUrl(parent: string, rowName: string): string {
  return `${parent.replace(/\/+$/u, "")}/${addressPart(rowName)}`;
}

const appAddress = (url: string) => /^app:\/\/[^/?#\s]+\/*$/iu.test(url.trim());

const PATH_EXCLUDED = "not opened: the crawl's includePaths or excludePaths leave its address out";
const NO_APP_REREADS = 2;
const NO_APP_REREAD_MS = 500;
const CRAWL_LIMIT_REACHED = "the crawl's limit was reached";
const NO_PAGE: ReadonlySet<string> = new Set([WALK_SWITCH_SKIP, IOS_ACTION_ROW, ...ANDROID_ROW_HAZARDS]);

export function appProblem(want: string, seen: string, platform: "ios" | "android", run: "crawl" | "scrape" = "crawl"): string | null {
  if (!seen.trim()) {
    return `no_app: the screen did not say which app it shows (${platform === "ios" ? "the read carried no bundle id" : "the phone reported no activity in front"}), so the ${run} stopped and tapped nothing more`;
  }
  if (seen.trim().toLowerCase() === want.trim().toLowerCase()) return null;
  const what = seen === "com.apple.springboard" ? "the home screen" : seen;
  return `wrong_app: ${what} is showing, not ${want}, so the ${run} stopped and tapped nothing more`;
}

export class CrawlGate {
  stop: string | null = null;
  private label: string | null = null;
  constructor(readonly want: string, readonly platform: "ios" | "android", readonly run: "crawl" | "scrape" = "crawl") {}
  check(seen: string, label = ""): string | null {
    const named = !seen.trim() && label.trim() && this.label !== null ? (label.trim() === this.label ? this.want : label.trim()) : seen;
    if (this.run === "scrape" && !named.trim()) return this.stop;
    this.stop ??= appProblem(this.want, named, this.platform, this.run);
    return this.stop;
  }
  opened(seen: string, label: string): string | null {
    if (this.platform === "ios" && !seen.trim() && label.trim()) this.label ??= label.trim();
    return this.check(seen, label);
  }
}

export interface CrawlDocument {
  markdown: string;
  warning?: string;
  metadata: { url: string; sourceURL: string; title?: string; depth: number; screensRead: number; reachedEnd: boolean; handle?: string };
}

interface CrawlError { url: string; error: string; timestamp: string }

interface Tab { name: string }

export interface PageRead {
  markdown: string; title: string; screensRead: number; reachedEnd: boolean; popups?: string[];
  tabs?: Tab[];
}

export interface CrawlPlugins {
  root(gate: CrawlGate, firstScreen: boolean): Promise<PageRead>;
  page(row: { name: string; url: string }, gate: CrawlGate, top?: boolean): Promise<PageRead>;
  tab?(name: string, gate: CrawlGate): Promise<boolean>;
  owned?(gate: CrawlGate): Promise<void>;
  write(index: number, doc: CrawlDocument): Promise<boolean>;
  now(): string;
  /** Keeps the frame a walk stopped on: its id, or null when nothing is kept. */
  keepFrame?(image: JevImage): Promise<string | null>;
  /** The frame an earlier crawl kept under `frame`, or null. */
  loadFrame?(continues: string, frame: string): Promise<JevImage | null>;
}

type CrawlWalker = { io: IosWalkIo; opts?: Pick<IosWalkOpts, "offsetPlace" | "verifyRowOpen" | "readRetrySpanMs" | "readRetryMs"> }
  & ({ appOf(r: IosRead): string | Promise<string> } | { front(signal?: AbortSignal): Promise<string> });

interface CrawlDeps extends CrawlPlugins {
  platform: "ios" | "android";
  app: string;
  walker(): Promise<CrawlWalker | { error: string }>;
}

interface CrawlStoppedAt { url: string; handle: string; window: { at: number; rows: string[] }; frame: string; app: string }

export interface CrawlResult {
  pages: number[];
  screensRead: number;
  errors: CrawlError[];
  stopped: { url: string; error: string } | null;
  /** Where a walk stopped, to resume from. */
  stoppedAt: CrawlStoppedAt | null;
  /** Each walked list's rows in order from its proven top, how many of them from the top the walk handled, and its tab when it is a tab's. */
  lists: Record<string, { rows: string[]; done: number; tab?: string }>;
  resumes: ResumeMark[];
  continues?: string;
}

class CrawlFailed extends Error {}

function crawlIo(w: CrawlWalker, gate: CrawlGate, full: () => boolean, page: NonNullable<IosWalkIo["page"]>) {
  let fresh: IosRead | null = null;
  let rowOpen = false;
  let away: string | null = null;
  const { keep: _keep, ...base } = w.io;
  const read = async (walk = false, newFrame: boolean | "verified" = false, readSignal?: AbortSignal): Promise<IosRead | { error: string }> => {
    const abortedErr = () => ({ error: w.io.halt() ?? "device_timeout: read timed out" });
    const sleepBounded = async (ms: number): Promise<boolean> => {
      if (!readSignal) return w.io.sleep(ms);
      if (readSignal.aborted) return true;
      let onAbort: (() => void) | undefined;
      const aborted = new Promise<boolean>((resolve) => {
        onAbort = () => resolve(true);
        readSignal.addEventListener("abort", onAbort, { once: true });
      });
      try {
        return await Promise.race([w.io.sleep(ms).catch(() => true), aborted]);
      } finally {
        if (onAbort) readSignal.removeEventListener("abort", onAbort);
      }
    };
    if (gate.stop) return { error: gate.stop };
    if (readSignal?.aborted) return abortedErr();
    if ("front" in w) {
      let app = await w.front(readSignal);
      for (let n = 0; !app.trim() && n < NO_APP_REREADS; n++) {
        if (readSignal?.aborted) return abortedErr();
        if (await sleepBounded(NO_APP_REREAD_MS)) return readSignal?.aborted ? abortedErr() : { error: "stopped (the run was stopped)" };
        if (readSignal?.aborted) return abortedErr();
        app = await w.front(readSignal);
      }
      if (readSignal?.aborted) return abortedErr();
      away = walk && rowOpen && app.trim() && appProblem(gate.want, app, gate.platform) ? app : null;
      if (away) return { tree: "", full: "", app };
      if (gate.check(app, "")) return { error: gate.stop! };
      const r = await w.io.read(newFrame, readSignal);
      return "error" in r ? r : { ...r, app };
    }
    let r = await w.io.read(newFrame, readSignal);
    if ("error" in r) return r;
    if (readSignal?.aborted) return abortedErr();
    let app = await w.appOf(r);
    for (let n = 0; gate.platform === "android" && !app.trim() && n < NO_APP_REREADS; n++) {
      if (readSignal?.aborted) return abortedErr();
      if (await sleepBounded(NO_APP_REREAD_MS)) return readSignal?.aborted ? abortedErr() : { error: "stopped (the run was stopped)" };
      if (readSignal?.aborted) return abortedErr();
      r = await w.io.read(true, readSignal);
      if ("error" in r) return r;
      if (readSignal?.aborted) return abortedErr();
      app = await w.appOf(r);
    }
    away = walk && rowOpen && gate.platform === "android" && app.trim() && appProblem(gate.want, app, gate.platform) ? app : null;
    if (away) return { ...r, app };
    const label = gate.platform === "ios" ? rootLabel(r.full) ?? "" : "";
    return gate.check(app, label) ? { error: gate.stop! } : { ...r, app };
  };
  const io: IosWalkIo = {
    ...base,
    read: async (newFrame, readSignal) => {
      const r = (newFrame === true || newFrame === "verified" ? null : fresh) ?? (await read(true, newFrame, readSignal));
      fresh = null;
      return r;
    },
    send: (verb, params, label, sendSignal) => {
      fresh = null;
      if (away && verb !== "back") gate.check(away);
      if (gate.stop) return Promise.resolve({ ok: false as const, error: gate.stop });
      rowOpen = (verb === "tap" && label !== undefined) || (away !== null && verb === "back");
      return sendSignal !== undefined ? w.io.send(verb, params, label, sendSignal) : w.io.send(verb, params, label);
    },
    page,
    halt: () => gate.stop ?? (full() ? CRAWL_LIMIT_REACHED : null) ?? w.io.halt(),
  };
  const check = async (): Promise<boolean> => {
    const r = await read();
    fresh = "error" in r ? null : r;
    return !gate.stop;
  };
  return { io, check };
}

export async function runCrawl(spec: CrawlSpec, deps: CrawlDeps): Promise<CrawlResult> {
  const gate = new CrawlGate(deps.app, deps.platform);
  const pages: number[] = [];
  const errors: CrawlError[] = [];
  let screensRead = 0;
  let nextIndex = 0;
  const err = (url: string, error: string) => errors.push({ url, error, timestamp: deps.now() });
  const popups: string[] = [];
  const bytesOf = (doc: CrawlDocument) => new TextEncoder().encode(JSON.stringify(doc)).length;
  const store = async (url: string, depth: number, r: PageRead, handle?: string): Promise<CrawlDocument | null> => {
    const warning = [...popups.splice(0), ...(r.popups ?? [])].join("; ");
    const doc: CrawlDocument = { markdown: r.markdown, ...(warning ? { warning } : {}),
      metadata: { url, sourceURL: url, ...(r.title ? { title: r.title } : {}), depth, screensRead: r.screensRead, reachedEnd: r.reachedEnd, ...(handle ? { handle } : {}) } };
    const bytes = bytesOf(doc);
    if (bytes > CRAWL_DOCUMENT_MAX_BYTES) {
      err(url, `document_too_large: the page's document is ${bytes} bytes, over the ${CRAWL_DOCUMENT_MAX_BYTES} one page may take, so it is not returned`);
      return null;
    }
    const index = nextIndex++;
    if (!(await deps.write(index, doc).catch(() => false))) {
      err(url, "not_stored: the page was read but its document could not be stored, so it is not returned");
      return null;
    }
    pages.push(index);
    screensRead += r.screensRead;
    return doc;
  };

  const walks = spec.maxDiscoveryDepth >= 1 && (spec.limit > 1 || !!spec.resume);
  const walker = walks ? await deps.walker() : null;
  if (walker && "error" in walker) throw new CrawlFailed(`crawl_unavailable: this phone cannot run a crawl's walk (${walker.error})`);
  let stopped: CrawlResult["stopped"] = null, stoppedAt: CrawlStoppedAt | null = null;
  const lists: CrawlResult["lists"] = {}, resumes: ResumeMark[] = [];
  const result = (): CrawlResult => ({ pages, screensRead, errors, stopped, stoppedAt, lists, resumes, ...(spec.resume ? { continues: spec.resume.continues } : {}) });
  const end = (url: string, error: string): CrawlResult => {
    err(url, error);
    stopped = { url, error };
    return result();
  };

  const openRoot = async (): Promise<PageRead> => {
    let read: PageRead;
    try {
      read = await deps.root(gate, !!walker);
    } catch (e) {
      throw new CrawlFailed(gate.stop ?? (e instanceof Error ? e.message : String(e)));
    }
    if (gate.stop) throw new CrawlFailed(gate.stop);
    await deps.owned?.(gate);
    if (gate.stop) throw new CrawlFailed(gate.stop);
    return read;
  };
  const root = spec.resume ? null : await openRoot();
  const rootDoc = root ? await store(spec.url, 0, root) : null;
  if (root && !rootDoc) throw new CrawlFailed(errors[0]!.error);
  if (!walker) return result();

  const seen = new Set<string>([spec.url]);
  const full = () => pages.length >= spec.limit;
  const nameOf = (it: { name?: string; text: string }) => it.name ?? it.text.split(" | ")[0]!;
  const thrown = (e: unknown) => (e instanceof Error ? e.message : String(e));

  const withRows = async (w: IosWalkResult) => {
    if (!rootDoc) return;
    const lines = w.all.map((it) => {
      const name = it.header ?? nameOf(it), value = it.header === undefined ? it.text.split(" | ").slice(1).join(" ") : "";
      return `- **${name}**${value ? `: ${value}` : ""}`;
    });
    const markdown = w.stopped && !lines.length
      ? rootDoc.markdown
      : [...(rootDoc.metadata.title ? [`# ${rootDoc.metadata.title}`] : []), ...lines].join("\n");
    const screens = Math.max(rootDoc.metadata.screensRead, w.screensRead);
    if (markdown === rootDoc.markdown && screens === rootDoc.metadata.screensRead && w.endProven === rootDoc.metadata.reachedEnd) return;
    const doc: CrawlDocument = { ...rootDoc, markdown, metadata: { ...rootDoc.metadata, screensRead: screens, reachedEnd: w.endProven } };
    if (bytesOf(doc) > CRAWL_DOCUMENT_MAX_BYTES || !(await deps.write(pages[0]!, doc).catch(() => false))) {
      err(spec.url, "rows_not_stored: the rows the walk listed on the start page could not be stored; the page keeps its first screen");
      return;
    }
    screensRead += screens - rootDoc.metadata.screensRead;
  };

  const walkRows = async (parent: string, depth: number, start = false, tab?: string, resume?: WalkFrom): Promise<boolean> => {
    const wk = walker;
    let proving = resume?.mode === "continue";
    const from = resume && { ...resume, proven: () => { proving = false; } };
    const opened = async (row: { name: string; handle?: Omit<RowHandle, "list"> }) => {
      const url = childUrl(parent, row.name);
      if (seen.has(url)) {
        err(url, "not returned: another row or tab of this page has the same name, so its address names both");
        return null;
      }
      seen.add(url);
      let read: PageRead;
      try {
        read = await deps.page({ name: row.name, url }, gate);
      } catch (e) {
        if (gate.stop) return gate.stop;
        if (e instanceof InterruptionStop) return e.unsure ? { popupUnsure: e.message } : e.message;
        err(url, `the page could not be read: ${thrown(e)}`);
        return null;
      }
      if (gate.stop || !(await check())) return gate.stop;
      if (await store(url, depth, read, row.handle && formatHandle({ list: parent, ...row.handle }))) wk.io.progress(pages.length);
      return null;
    };
    const c = crawlIo(wk, gate, full, opened);
    const check = c.check;
    const w = await walkIosList(interruptionIo(c.io, () => proving || spec.haltOnInterruption, popups, true), {
      levels: 2, maxLast: Infinity, pagination: false, childCap: 0, ...wk.opts, ...(from ? { from } : {}),
      select: (_text, name) => (pathAllowed(spec, childUrl(parent, name)) ? null : PATH_EXCLUDED),
    });
    if ("error" in w && resume) throw new CrawlFailed(gate.stop ?? w.error);
    if ("error" in w) {
      const why = gate.stop ?? `the rows of this page were not opened: ${w.error}`;
      if (gate.stop || wk.io.halt() || ("needsHelp" in w && w.needsHelp)) { end(parent, why); return false; }
      err(parent, why);
      return true;
    }
    if (start) await withRows(w);
    const names = w.all.map(nameOf);
    lists[parent] = { rows: names, done: w.stopped ? Math.min(w.stopped.at - 1, names.length) : names.length, ...(tab ? { tab } : {}) };
    if (w.resumed) resumes.push({ ...w.resumed, when: deps.now() });
    if (w.stopped && w.stopPoint) {
      const sp = w.stopPoint, at = w.all.find((it) => it.pos === sp.at);
      stoppedAt = { url: at ? childUrl(parent, nameOf(at)) : parent, handle: formatHandle(handleAt(parent, names, sp.at - 1)), window: sp.window,
        frame: (sp.frame && (await deps.keepFrame?.(sp.frame).catch(() => null))) || "", app: sp.app };
    }
    for (const it of w.all) {
      const url = childUrl(parent, nameOf(it));
      if (it.skipped === PATH_EXCLUDED) continue;
      if (it.other_app) err(url, `other_app: the row opens ${it.other_app}, not ${deps.app}; a crawl reads no other app, so it went Back to the list and went on`);
      else if (it.open_unconfirmed) err(url, `open_unconfirmed: ${it.skipped}; the crawl went on`);
      else if (it.skipped && !NO_PAGE.has(it.skipped)) err(url, `not_read: ${it.skipped}; the crawl went on`);
    }
    if (gate.stop || (w.stopped && w.stopped.reason !== CRAWL_LIMIT_REACHED)) {
      const at = w.stopped ? w.all.find((it) => it.pos === w.stopped!.at) : undefined;
      end(at ? childUrl(parent, nameOf(at)) : parent, gate.stop ?? w.stopped!.reason);
    }
    return !gate.stop && !w.stopped && !full();
  };

  const toTab = async (tab: { name: string; url: string }): Promise<"tapped" | "same" | { error: string; ends: boolean }> => {
    try {
      return (await deps.tab!(tab.name, gate)) ? "tapped" : "same";
    } catch (e) {
      if (e instanceof InterruptionStop) return { error: e.message, ends: true };
      return { error: gate.stop ?? `the tab was not opened: ${thrown(e)}`, ends: !!gate.stop };
    }
  };

  if (spec.resume) {
    const r = spec.resume, list = r.handle.list.replace(/\/+$/u, ""), tabUrl = r.tab ? childUrl(spec.url, r.tab) : null;
    if (!walker) throw new CrawlFailed("a resumed crawl walks a list, so its maxDiscoveryDepth must be at least 1");
    if (list !== spec.url.replace(/\/+$/u, "") && list !== tabUrl) throw new CrawlFailed(`the row handle's list ${list} is not ${spec.url} or one of its tabs`);
    if (r.mode !== "continue") {
      await openRoot();
      const shown = r.tab ? await toTab({ name: r.tab, url: tabUrl! }) : "same";
      if (typeof shown === "object") throw new CrawlFailed(shown.error);
    }
    const frame = r.mode !== "startOver" && r.stop?.frame ? (await deps.loadFrame?.(r.continues, r.stop.frame).catch(() => null)) ?? null : null;
    await walkRows(list, r.tab ? 2 : 1, false, r.tab, { mode: r.mode, handle: r.handle, rows: r.rows, ...(r.done !== undefined ? { done: r.done } : {}),
      ...(r.stop ? { stop: { window: r.stop.window, frame, app: r.stop.app } } : {}) });
    return result();
  }
  if (!root) return result();
  const tabs = (appAddress(spec.url) && deps.tab ? root.tabs ?? [] : []).map((t) => ({ ...t, url: childUrl(spec.url, t.name) }));
  let startTab = tabs.find((t) => root.title.trim() && addressPart(t.name) === addressPart(root.title));
  let left = false;
  const opened: typeof tabs = [];
  for (const tab of tabs) {
    if (full()) return result();
    if (tab === startTab) continue;
    if (!pathAllowed(spec, tab.url)) continue;
    const tapped = await toTab(tab);
    if (gate.stop) return end(tab.url, gate.stop);
    if (typeof tapped === "object" && tapped.ends) return end(tab.url, tapped.error);
    if (tapped === "same") { startTab ??= tab; continue; }
    left = true;
    if (tapped !== "tapped") { err(tab.url, tapped.error); continue; }
    let read: PageRead;
    try {
      read = await deps.page(tab, gate, true);
    } catch (e) {
      if (gate.stop) return end(tab.url, gate.stop);
      if (e instanceof InterruptionStop) return end(tab.url, e.message);
      err(tab.url, `the page could not be read: ${thrown(e)}`);
      continue;
    }
    if (read.markdown === root.markdown) { startTab ??= tab; continue; }
    seen.add(tab.url);
    await deps.owned?.(gate);
    if (gate.stop) return end(tab.url, gate.stop);
    if (await store(tab.url, 1, read)) {
      walker.io.progress(pages.length);
      opened.push(tab);
    }
  }

  if (full()) return result();
  if (left) {
    if (!startTab) return end(spec.url, "the rows of this page were not opened: none of its tab bar's tabs showed it again");
    const shown = await toTab(startTab);
    if (typeof shown === "object") return end(startTab.url, shown.error);
  }
  if (!(await walkRows(spec.url, 1, true))) return result();

  if (spec.maxDiscoveryDepth < 2) return result();
  for (const tab of opened) {
    const tapped = await toTab(tab);
    if (gate.stop) return end(tab.url, gate.stop);
    if (typeof tapped === "object" && tapped.ends) return end(tab.url, tapped.error);
    if (typeof tapped === "object") err(tab.url, tapped.error);
    else if (!(await walkRows(tab.url, 2, false, tab.name))) return result();
  }
  return result();
}
