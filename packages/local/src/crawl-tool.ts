import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import type { Usage } from "@earendil-works/pi-ai";
import type { StructuredNode } from "@lusor/format";
import { Type, type TSchema } from "typebox";
import { Guard } from "typebox/guard";
import type { Egress } from "./egress.js";
import { cut, screenPathOf } from "./element-ids.js";
import { pairedScrollSpan, pairedScrollWord, type IosScrollAreas } from "./ios-scroll-areas.js";
import { iosStatusBarTapPoint } from "./ios-status-bar-tap.js";
import { addsNothing, barTitles, chromeLabels, commonTexts, hasAnyWords, itemDetails, labelScreens, screenTexts, withoutRowState } from "./rows.js";
import type { ListIdentity, ScrollWord, SignalRect as ScrollRect } from "./scroll-signal.js";
import type { AppMapRecorder } from "./app-map.js";
import { appMapAction } from "./app-map.js";
import { cropFrames } from "./frame-box.js";
import type { JevAnswer, JevImage, JevQuestion, JevText } from "./checker.js";
import { ANDROID_TREE, androidListingTree, androidListingView, androidUnit, androidWalkFull, listingRowDoubt } from "./crawl-android-walk.js";
import { IOS_NO_CATCH, normTitle, walkIosList, type IosRead, type IosWalkIo, type IosWalkOpts, type PageText, type WalkFrom } from "./crawl-walk.js";
import { InteractStoppedError, type InteractEngine } from "./interact-engine.js";
import { CONTINUE_UNPROVEN, formatHandle, handleAt, parseHandle, isResumeMode, rowSlug, type ResumeMark, type ResumeMode, type RowHandle } from "./row-handle.js";
import { bankedOpenedCount, mapCursorValues, projectedTitle } from "./map-event.js";
import { mapShotsShown } from "./map-shot.js";
import { keyboardRect } from "./keyboard-rect.js";
import { runCrawl, type CrawlPlugins, type CrawlResult, type CrawlSpec } from "./crawl.js";
import { listRowsTop, listingTree, type ListingView, type RestTop } from "./listing-tree.js";
import { lineChecker } from "./listing-lines.js";
import { findKey, iosEdgeBack, iosSheetDismiss } from "./ios-rows.js";
import { foregroundId, type DeviceDriver, type PageMotion, type PageMotionRequest } from "./device-driver.js";
import type { ListArea } from "./list-shift.js";
import { TREE_READS_NO_PICTURE, type ReadKind } from "./read-gate.js";
import { InterruptionStop, interruptionIo, interruptionLook, type InterruptionAnswers, type InterruptionSeen } from "./interruption.js";
import { DeviceProfileRefusal } from "./device-profile.js";
import { androidTreePopup, declaredDialog, treeInterruption, type Popup } from "./interruption-tree.js";

interface MapSessionConfig {
  platform: "android" | "ios";
  session_id: string;
  verify_work: boolean;
  stealth_input: boolean;
  recording_max_duration_secs: number;
}

interface IndexedElement {
  index: number;
  bounds: { left: number; top: number; right: number; bottom: number };
  text: string;
  stable_id: string;
  resource_id: string;
  class_name: string;
  content_desc?: string;
  focused?: boolean;
  field_text?: string;
}

interface IosFullSnapshot { tree: string; snapshot_id: string; size: { width: number; height: number }; filter: string; application?: string }

interface ScrollArea {
  container?: ScrollRect;
  ownForward?: boolean;
  anyForward?: boolean;
  obstacles?: ScrollRect[];
  covers?: ScrollRect[];
  key?: string;
  scroll?: ScrollWord;
  list?: ListIdentity;
}

interface ProgressCellInput { row: string; column: string; value: string | number | boolean | null }

interface ProgressCursorState { aim: number | null; processed: number | null; last: string | null; next: string }

interface ProgressLedgerState { cells: ProgressCellInput[]; cursor: ProgressCursorState | null }

interface ProgressFieldInput {
  cursor: { aim?: number | null; processed?: number | null; last?: string | null; next?: string; step?: number | null };
  list?: ProgressCellInput[];
  plan?: string[];
}

interface CheckerUsage { requestId: string; purpose: string; model: string; usage: Usage; latencyMs?: number; isError?: boolean }

interface ScrollSize { width: number; height: number }

interface ChainRead {
  tree: string;
  elements: IndexedElement[];
  summary: string;
  size?: ScrollSize;
  area?: ScrollArea;
}

export interface IosMap {
  read: (signal: AbortSignal | undefined) => Promise<ChainRead | { error: string }>;
  tree: () => string;
  size: () => { width: number; height: number };
  snapshot: (signal?: AbortSignal) => Promise<IosFullSnapshot | null>;
  pairSnapshot: () => IosFullSnapshot | null;
  areas: () => IosScrollAreas | undefined;
  shot: (signal?: AbortSignal, after?: number) => Promise<JevImage | { error: string }>;
  hasReusableHold?: () => boolean;
  withReadShot?: <T>(run: (takeReused: (expectedSeq: number) => JevImage | null) => Promise<T>, opts?: { parallelFresh?: boolean }) => Promise<T>;
  walk: (verb: string, params: Record<string, unknown>, signal?: AbortSignal, sendGateSkip?: "mechanical") => Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; error: string; unsupported?: true }>;
}

interface MapItem {
  id: string;
  pos: number;
  page: number;
  text: string;
  title?: string;
  wrong_page?: true;
  header?: string;
  group?: string;
  kind?: string;
  details?: string;
  children?: Array<{ text: string; details?: string; skipped?: string }>;
  skipped?: string;
  details_incomplete?: true;
  state?: "done" | "not done";
  state_note?: string;
  state_source?: "tree" | "crop" | "page";
  opened_page?: string;
  page_unread?: true;
  handle?: string;
}

type PageItem = { pos: number; header: string } | (Omit<MapItem, "id" | "page"> & { header?: never });
type MapPage = { page: number; items: PageItem[] };
type MapFailure = { error: string; pages?: never; new_pages?: never };
type MapOutput = Record<string, unknown> & (MapFailure | {
  error?: never;
  pages: MapPage[];
  new_pages?: MapPage[];
  levels: number;
  levels_asked?: number;
  range: [number, number];
});

type MapUpdate = (u: { content: Array<{ type: "text"; text: string }>; details: Record<string, unknown> }) => void;
type WalkRequest = { levels: number; max_items?: number; pagination?: boolean; from?: Resume; rowsF: RowsFilter | undefined; haltOnInterruption: boolean };

function identicalGroups(items: readonly MapItem[]): Array<{ keep: { pos: number; id: string }; extras: Array<{ pos: number; id: string }> }> {
  const by = new Map<string, MapItem[]>();
  for (const it of items) {
    if (!it.details || it.details_incomplete) continue;
    const key = JSON.stringify([it.details, it.children ?? []]);
    by.set(key, [...(by.get(key) ?? []), it]);
  }
  return [...by.values()].filter((g) => g.length > 1)
    .map((g) => [...g].sort((a, b) => a.pos - b.pos))
    .sort((a, b) => a[0]!.pos - b[0]!.pos)
    .map(([k, ...rest]) => ({ keep: { pos: k!.pos, id: k!.id }, extras: rest.map((x) => ({ pos: x.pos, id: x.id })) }));
}

type Resume = { handle: RowHandle; mode: ResumeMode };

function parseResume(continueFrom: unknown, resume: unknown): { from?: Resume } | { error: string } {
  if (continueFrom === undefined) return resume === undefined ? {} : { error: "resume needs continueFrom: the row handle a previous crawl call gave as next" };
  const handle = typeof continueFrom === "string" ? parseHandle(continueFrom) : null;
  if (!handle) return { error: "continueFrom must be a row handle like app://settings~at(13)after(personal-hotspot)before(control-centre): a previous crawl call's next" };
  if (resume !== undefined && !isResumeMode(resume)) return { error: "resume must be \"continue\", \"startOver\" or \"goto\"" };
  return { from: { handle, mode: resume ?? "continue" } };
}

interface RowsFilter { contains?: string | string[]; checked?: boolean; repeated?: true }
function parseRowsFilter(o: unknown): RowsFilter | { error: string } | undefined {
  if (o === undefined || o === null) return undefined;
  if (!Guard.IsObjectNotArray(o)) return { error: "rows must be an object like {\"contains\":\"Tue\",\"checked\":false}" };
  const bad = Object.keys(o).filter((k) => k !== "contains" && k !== "checked" && k !== "repeated");
  if (bad.length) return { error: `rows: unknown key ${bad.join(", ")} (use contains, checked and/or repeated)` };
  const { contains, checked, repeated } = o;
  const filter: RowsFilter = {};
  if (contains !== undefined) {
    if (typeof contains === "string" && contains.trim()) filter.contains = contains.trim();
    else if (Array.isArray(contains) && contains.length && contains.every(Guard.IsString) && contains.every((n) => n.trim())) filter.contains = contains.map((n) => n.trim());
    else return { error: "rows.contains must be a non-empty string or a non-empty list of non-empty strings" };
  }
  if (checked !== undefined && typeof checked !== "boolean") return { error: "rows.checked must be true or false" };
  if (repeated !== undefined && typeof repeated !== "boolean") return { error: "rows.repeated must be true or false" };
  if (contains === undefined && checked === undefined && repeated !== true) return undefined;
  if (checked !== undefined) filter.checked = checked;
  if (repeated) filter.repeated = true;
  return filter;
}

const CRAWL_TOOL_SNIPPET = "crawl({levels?,max_items?,pagination?,continueFrom?,resume?,rows?}): map the list on the screen from its top to its proven end: every row with its position (pos), text and page. levels 2 opens each row (a tap on it, checked on screenshots), reads its whole page and goes Back; levels 3 (iPhone only) also opens up to 5 rows on each item's page. Opening can change app state (e.g. mark mail read). Switch rows are listed, not opened. rows {contains} (levels 2+): opens only the rows whose text has the name as a whole word, any case; contains takes one name or a list; the other rows are listed, not opened. Every crawl call without continueFrom scrolls the list to its top itself (never scroll first) and walks it from there, so pass every name you need in one call; with no rows filter, levels 2 opens every row. rows {repeated:true} opens every row whose name repeats, in one call. Rows sharing a name are each opened once, at their own place; one whose page does not show what tells it apart (its date, amount) is not read and says identity_unproven. A popup or a Face ID or passcode prompt is closed once by its close control (nothing is typed); one that stays, or any with haltOnInterruption true, stops it with needs_help: ask the user. Partial maps start with INCOMPLETE and give next, a row handle: call crawl again with continueFrom=next (resume \"continue\", the default, carries on in place only where it proves the same app, page and place, else refuses with continue_unproven; \"startOver\" walks again from the proven top past the rows handled; \"goto\" moves to the handle's row); never decide from a partial map.";

const MAP_HALT_ON_INTERRUPTION = "false (default): a popup, sheet, passcode or Face ID prompt over the screen is backed out of once, by the close " +
  "control the screen checker boxes (or the Back key on Android when it boxes none), and noted; if it does not close, the map stops with needs_help. " +
  "true: the first interruption stops the map with needs_help and nothing is pressed: ask the user.";

type MapParams = { levels?: number; max_items?: number; pagination?: boolean; continueFrom?: string; resume?: string; rows?: unknown; haltOnInterruption?: boolean };

const MAP_AFTER_CHANGES_OFF = "this map plus your own changes is the list: k deletes leave count - k, k adds count + k. Confirm each change " +
  "on the screen it returns you to (the row gone, no error, no undo) and cite this map and those screens in done(); a re-map or reopening items is not needed to confirm them";
const MAP_SNAPSHOT_NOTE = "rows already read are not re-checked: each is as it was when read, so a list that changes behind the walk can differ from this map";
const MAP_AFTER_CHANGES_ON = "Double-check work is on: after your changes, confirm them once with crawl levels 1 (titles only); never levels 2, never reopen items to confirm a change";

type MapCheckerAsk = (purpose: string, images: JevImage[] | Record<string, JevImage> | JevText, questions: Record<string, JevQuestion>,
  opts: { signal?: AbortSignal; logFields?: Record<string, unknown>; mayDispatch?: () => boolean; partial?: boolean; observeUsage?: (u: CheckerUsage) => void }) => Promise<Record<string, JevAnswer>>;

interface CrawlToolDeps {
  session: { config: MapSessionConfig; waitScale: number; recordingBudgetDeadlineMs: number };
  host: {
    registerToolMU<TParams extends TSchema = TSchema>(def: ToolDefinition<TParams, Record<string, unknown>, unknown>): void;
    ProgressField: TSchema;
    processProgressField: (progress: ProgressFieldInput) => Promise<void>;
    activeToolCalls: ReadonlyMap<string, { startedStepIndex: number }>;
  };
  device: {
    engine: InteractEngine;
    sleepWithAbort: (ms: number, signal?: AbortSignal) => Promise<boolean>;
    ANDROID_CATCH_BACK_PX: number;
  };
  reads: {
    lastCaptureNodes: () => readonly StructuredNode[];
    foregroundApp: DeviceDriver["foregroundApp"];
    frontApp: (signal?: AbortSignal) => Promise<string>;
    lastCaptureKeyboard: () => readonly StructuredNode[];
    lastCaptureSize: () => ScrollSize | undefined;
    iosMap: () => IosMap | null;
    listing?: (signal?: AbortSignal, fresh?: boolean | "verified") => Promise<ListingView | { error: string }>;
    listsFromShot?: (signal?: AbortSignal) => Promise<boolean>;
    pageMotion?: NonNullable<DeviceDriver["pageMotion"]>;
    readCounts?: () => Record<ReadKind, number>;
    /** Reads an opened row's page to its end with the host's page reader: its lines, whether its end was reached and the screens
     *  read. Absent: the walk reads each page itself. */
    page?: (row: { name: string; app?: string }, o: { haltOnInterruption: boolean; notes: string[]; signal?: AbortSignal }) => Promise<{ lines: string[]; reachedEnd: boolean; screens: number }>;
  };
  shots: {
    mapShot: (signal?: AbortSignal, after?: number) => Promise<JevImage | { error: string }>;
    frameAfter?: (placed: JevImage, signal?: AbortSignal) => Promise<JevImage | null>;
    screenshotsBlocked: () => boolean;
    keep: (image: JevImage, label: string, stepIndex: number | null) => string | null;
  };
  options: {
    checker: () => { ask: MapCheckerAsk } | { problem: string; treeOnly?: true };
    popupAnswers?: InterruptionAnswers;
    haltOnInterruption?: boolean;
    verifyRowOpen?: boolean;
    readRetrySpanMs?: number;
    readRetryMs?: readonly number[];
  };
  privacy: { egress: Egress; console: Pick<Console, "log" | "warn" | "error"> };
  ledger: { ledgerState: ProgressLedgerState; appendLedgerLine: (cursor: ProgressCursorState, cells: ProgressCellInput[]) => void };
  routes: { appMap: Pick<AppMapRecorder, "noteStep"> };
}

interface CrawlHost extends CrawlPlugins {
  app: string;
  fromShot: boolean;
  listingApp?: () => Promise<string>;
}

interface CrawlToolHandle {
  takeResume(): string | null;
  clearResume(): void;
  crawl(spec: CrawlSpec, host: CrawlHost, signal?: AbortSignal): Promise<CrawlResult>;
}

const MOTION_MS = 5_000;
const MOTION_LEFT = 0.03, MOTION_RIGHT = 0.8;

function combineSignals(a?: AbortSignal, b?: AbortSignal): AbortSignal | undefined {
  if (a && b) return AbortSignal.any([a, b]);
  return a ?? b;
}

function readAbortError(
  external: AbortSignal | undefined,
  readSignal: AbortSignal | undefined,
  stoppedText: string,
  t0: number,
  fallback?: string,
): string {
  if (external?.aborted) return stoppedText;
  if (readSignal?.aborted) return `device_timeout: read timed out after ${Math.max(0, Date.now() - t0)} ms`;
  return fallback ?? stoppedText;
}

function motionBand(area: ListArea, k: number): Omit<PageMotionRequest, "beforeMs"> | null {
  const w = area.space.width;
  let right = MOTION_RIGHT * w;
  for (const [x, y, , h] of area.skip) if (x >= w / 2 && y < area.bottom && y + h > area.top) right = Math.min(right, x);
  const left = MOTION_LEFT * w;
  if (right - left < w / 3 || area.bottom <= area.top) return null;
  return { band: [left * k, area.top * k, right * k, area.bottom * k], screenWidth: w * k };
}

export function registerCrawlTool(deps: CrawlToolDeps): CrawlToolHandle {
  const {
    session: { config, waitScale, recordingBudgetDeadlineMs },
    host: { registerToolMU, ProgressField, processProgressField, activeToolCalls },
    device: { engine, sleepWithAbort, ANDROID_CATCH_BACK_PX },
    reads: { lastCaptureNodes, lastCaptureKeyboard, lastCaptureSize, iosMap, listing: shotListing, listsFromShot, readCounts,
      foregroundApp, frontApp, pageMotion, page: pageReader },
    shots: { mapShot, frameAfter, screenshotsBlocked, keep },
    options: { checker, popupAnswers = new Map(), haltOnInterruption: haltByDefault = false, verifyRowOpen = true, readRetrySpanMs, readRetryMs },
    privacy: { egress, console },
    ledger: { ledgerState, appendLedgerLine },
    routes: { appMap },
  } = deps;
  const noFrame = (why: string): InterruptionSeen => ({ name: "a popup over the app", unsure: `may cover the app (no frame of the screen could be taken: ${cut(why, 160, "")})` });
  const walkListing = async (signal?: AbortSignal) => (shotListing && (await listsFromShot?.(signal) ?? true) ? shotListing : undefined);


  const ROWS_SKIP = "not opened: the rows filter did not select it";
  let incAt: string | null = null;
  let mapResumePending: string | null = null;
  let mapCallKey: string | null = null;
  let mapShotStep: number | null = null;
  const keepMapShot = (image: JevImage, label: string): string | null => keep(image, label, mapShotStep);
  let mapListIdentity = "";
  let mapRowKeys = new Map<number, string>();
  const bankedRowKeys = new Map<string, string>();
  let mapListAppendOnly = false;
  let lastMap: { list: string; names: string[]; items: MapItem[]; resumes: ResumeMark[]; stop?: NonNullable<WalkFrom["stop"]> } | null = null;
  const keyNoState = (k: string) => { const [head, ...ts] = k.split("\u001f"); return `${head}\u001f${withoutRowState(ts.join(" | "))}`; };
  const MAP_STALL_MS = 60_000;
  const MAP_AGENT_RESERVE_MS = 120_000;
  const MAP_CHILD_CAP = 5;

  if (config.platform === "android" || config.platform === "ios") {
    registerToolMU({
      name: "crawl",
      label: "Map List",
      promptSnippet: CRAWL_TOOL_SNIPPET,
      description: "Map the list on the screen, from its top to its proven end: every row with its position from the top (pos), its text and " +
          "the page it was first seen on, the exact count and whether the end is proven (the list's own can't-scroll signal plus a flick that moves nothing or, when the list gives no such signal, " +
          "screenshots that show no new row). " +
          "levels 2 also opens each row by a tap on it (the opened page checked on screenshots as that row's), reads its whole " +
          "page (scrolled to its end) and goes Back, checking the list came back; levels 3 (iPhone only) also opens up to " + MAP_CHILD_CAP + " rows on each " +
          "item's page. In read mode tree crawl takes levels 1 only on Android. Opening rows can change app state (e.g. it can mark messages read), so use levels 2+ only when the task needs " +
          "item contents. rows {contains} (levels 2+) opens only the rows whose text has the name as a whole word, any case; contains takes one name or " +
          "a list; the other rows are listed, not opened. Every crawl call without continueFrom scrolls the list to its top itself (never scroll first) and walks it from there, so pass every name you need in one call; with no rows filter, levels 2 opens every row. rows {repeated:true} opens every row whose name repeats, in one call. It never taps a row holding a switch. Rows sharing one name are each opened once, by a tap at their own place " +
          "on the screen; a row whose page does not show what tells it from the others (its date, amount, ...) is not read and says " +
          "identity_unproven; rows so alike that the list's place on the screen cannot be proven after a Back are listed, not opened, and say so. " +
          "An opened item whose page showed nothing within 4 s is listed with page_unread and skipped \"not read: …\": its content is unknown, not empty. " +
          "A popup or a Face ID or passcode prompt is closed once by its close control (nothing is typed; a row whose tap brought up a passcode prompt is skipped); one that stays, or any with haltOnInterruption true, stops it with needs_help: ask the user. If it stops early the result starts with INCOMPLETE " +
          "and gives stopped_at, the reason and next, the row handle to resume from: call again with continueFrom = next. Every item carries its handle. resume \"continue\" (default) " +
          "carries on from the screen as it is, only where it proves the same app, the list with nothing over it, the screen's rows at the stop's place in the map and the stop's frame, else it refuses with continue_unproven and sends nothing; " +
          "\"startOver\" walks again from the list's proven top and opens nothing above the handle's row; \"goto\" moves to the handle's row by the map; a handle whose row is not found ends with handle_not_found, its row untapped. " +
          "A resumed call returns the joined map, with resumes. Rows already read are not re-checked: a list " +
          "that changes behind the walk can differ from the map. Decide from the map only when it is complete.",
      parameters: Type.Object({
        levels: Type.Optional(Type.Integer({ minimum: 1, maximum: 3, description: "1 = the list only (default); 2 = open each item and read it; 3 = also open rows on each item's screen (capped; iPhone only)." })),
        max_items: Type.Optional(Type.Integer({ minimum: 1, description: "Most items to map from the starting item (default: all)." })),
        pagination: Type.Optional(Type.Boolean({ description: "At the end of the list, tap a load-more / next-page control and go on (default false)." })),
        continueFrom: Type.Optional(Type.String({ description: "Resume from this row handle: a previous call's next (or an item's handle)." })),
        resume: Type.Optional(Type.Union([Type.Literal("continue"), Type.Literal("startOver"), Type.Literal("goto")], { description: "How continueFrom resumes: continue (default), startOver or goto." })),
        rows: Type.Optional(Type.Object({ contains: Type.Optional(Type.Union([Type.String(), Type.Array(Type.String(), { minItems: 1 })])), checked: Type.Optional(Type.Boolean()), repeated: Type.Optional(Type.Boolean()) }, { description: "levels 2+: open only the rows whose text contains this name, or any of these names as whole words (any case; \"Fri\" is not in \"Fridge\") and/or whose checkbox is (un)checked; the other rows are listed, not opened. Every crawl call without continueFrom scrolls the list to its top itself (never scroll first) and walks it from there, so pass every name you need in one call; with no rows filter, levels 2 opens every row. rows {repeated:true} opens every row whose name repeats, in one call. Given together, a row must match every key." })),
        haltOnInterruption: Type.Optional(Type.Boolean({ description: MAP_HALT_ON_INTERRUPTION })),
        progress: ProgressField,
      }),
      async execute(_toolCallId, params, signal, onUpdate) {
        await processProgressField(params.progress as ProgressFieldInput);
        mapResumePending = null;
        const t0 = Date.now(), reads0 = readCounts?.();
        mapShotStep = activeToolCalls.get(_toolCallId)?.startedStepIndex ?? null;
        const out = await runCrawlTool(params, signal, t0, onUpdate)
          .catch((e: unknown): MapOutput => ({ error: `crawl failed: ${cut(String(e), 300, "")}` }))
          .finally(() => { mapShotStep = null; });
        out.wall_ms = Date.now() - t0;
        if (reads0 && readCounts) { const now = readCounts(); out.reads = { tree: now.tree - reads0.tree, picture: now.picture - reads0.picture }; }
        for (const page of out.pages ?? []) {
          for (const item of page.items) {
            if (item.header !== undefined || item.title !== undefined) continue;
            const title = projectedTitle(item.text, egress.project);
            if (title) item.title = title;
          }
        }
        const { checker_log, walk_trace: _trace, visit_order: _visit, item_at: _itemAt, reads: _reads, new_pages: _new, ...rawShown } = out;
        let shown: Record<string, unknown> = mapShotsShown(rawShown);
        const inc = incompleteLine(out);
        const listKey = mapCallKey ?? "";
        const again = !!inc && incAt === listKey;
        incAt = inc ? listKey : null;
        const askedLimit = params.max_items !== undefined && out.stopped_at === undefined && /max_items/.test(String(out.end ?? ""));
        mapResumePending = askedLimit ? null : inc?.match(/continueFrom="([^"]+)"/)?.[1] ?? null;
        const warn = !inc ? "" : again
          ? "INCOMPLETE AGAIN: THIS LIST STOPPED PARTIAL TWICE IN A ROW. The map below is NOT the list: do NOT delete, merge, move or decide anything from it, and do not guess the missing items. Call crawl once more as the next line says; if it stops again, report that the list could not be mapped and stop.\n"
          : "INCOMPLETE: THIS MAP IS PARTIAL. Do not delete, merge or decide anything from it. Call crawl again as the next line says, or report that the list could not be mapped.\n";
        const unread = !inc && out.screen_unread ? "The screen could not be read after the last item: read the screen; if an item's screen or a dialog is open, go back to the list before acting. Every item was read: the map below is complete.\n" : "";
        const banked = bankMapItems(out.new_pages ? { ...out, pages: out.new_pages } : out);
        mapRowKeys = new Map();
        if (banked) { out.results_banked = banked; shown = { ...shown, results_banked: banked }; }
        else { syncWalkCursor(out); if (ledgerState.cursor && out.opened_total !== undefined) appendLedgerLine(ledgerState.cursor, []); }
        return { content: [{ type: "text", text: `${inc ? `${warn}${inc}\n` : unread}crawl: ${JSON.stringify(shown)}` }], details: { ...out, ...(out.error ? { error: true } : {}), ...(checker_log ? { checker_log } : {}) } };
      },
    });
  }

  function bankedItem(row: string, column = "item"): unknown {
    for (let i = ledgerState.cells.length - 1; i >= 0; i--) {
      const c = ledgerState.cells[i]!;
      if (c.row === row && c.column === column) return c.value;
    }
    return undefined;
  }
  function syncWalkCursor(out: Record<string, unknown>): void {
    const walk = mapCursorValues(out, egress.project);
    if (!walk || !ledgerState.cursor) return;
    const processed = bankedOpenedCount(ledgerState.cells, mapListIdentity || "list");
    out.opened_total = processed;
    ledgerState.cursor = { ...ledgerState.cursor, aim: walk.aim ?? ledgerState.cursor.aim, processed, last: walk.last ?? ledgerState.cursor.last };
  }
  function bankMapItems(out: MapOutput): { rows: number; row_ids: string; note: string } | null {
    if (!out.pages) return null;
    const cells: ProgressCellInput[] = [];
    const ids: string[] = [];
    const kept: string[] = [];
    const keptWhole: string[] = [];
    for (const g of out.pages) {
      for (const it of g.items) {
        if (it.header !== undefined || typeof it.details !== "string") continue;
        const base = `${mapListIdentity || "list"}: item ${it.pos}, page ${g.page}`;
        let row = base;
        const rk = mapRowKeys.get(it.pos);
        const taken = (id: string) => {
          const held = bankedItem(id);
          if (held === undefined) return false;
          const hk = bankedRowKeys.get(id);
          return rk !== undefined && hk !== undefined ? keyNoState(hk) !== keyNoState(rk) : withoutRowState(String(held)) !== withoutRowState(it.text ?? "");
        };
        const otherDetails = (id: string) => { const d = bankedItem(id, "details"); return mapListAppendOnly && d !== undefined && d !== it.details; };
        let n = 2;
        for (; taken(row); n++) row = `${base} (${n})`;
        if (otherDetails(row)) {
          const first = row;
          for (; taken(row) || otherDetails(row); n++) row = `${base} (${n})`;
          kept.push(`${first} → ${row}`);
        }
        if (rk !== undefined) bankedRowKeys.set(row, rk);
        ids.push(row);
        if (it.details_incomplete && bankedItem(row, "lusor_status") === "succeeded") { keptWhole.push(row); continue; }
        cells.push({ row, column: "item", value: it.text ?? "" }, { row, column: "details", value: it.details },
          { row, column: "lusor_status", value: it.details_incomplete ? "partial" : "succeeded" });
        cells.push({ row, column: "lusor_status_note", value: it.details_incomplete ? "the item's screen may not have been read whole (details_incomplete)" : null });
      }
    }
    if (!ids.length || !ledgerState.cursor) return null;
    ledgerState.cells.push(...cells);
    syncWalkCursor(out);
    appendLedgerLine(ledgerState.cursor, cells);
    const whole = keptWhole.length ? ` ${keptWhole.length} item(s) read partially this time kept their complete earlier capture (${keptWhole.slice(0, 5).join("; ")}${keptWhole.length > 5 ? "; …" : ""}).` : "";
    const dup = kept.length ? ` ${kept.length} item(s) were captured with details other than their row's banked ones, so each was banked as a new row and the earlier row kept, as an untitled list's rows are append-only (${kept.slice(0, 5).join("; ")}${kept.length > 5 ? "; …" : ""}): if the two are one item, keep the right row and drop the other in done().` : "";
    return { rows: ids.length, row_ids: ids.length > 1 ? `${ids[0]} … ${ids.at(-1)}` : ids[0]!,
      note: `these items are already rows of this run's results (done() includes them): do not copy them into progress.list; a done() row with the same row id replaces one.${dup}${whole}` };
  }

  async function crawlIos(a: WalkRequest, signal: AbortSignal | undefined, t0: number, onUpdate?: MapUpdate): Promise<MapOutput> {
    const { rowsF } = a;
    if (!iosMap()) return { error: "crawl is not available on this phone. Nothing was done." };
    if (rowsF?.checked !== undefined) return { error: "on the iPhone the rows filter takes `contains` and `repeated` only (no `checked`). Nothing was done." };
    const listing = await walkListing(signal);
    const io = await iosWalkIo(signal, t0, onUpdate, listing);
    if ("error" in io) return io;
    return runWalk(io, { levels: a.levels, from: a.from, max_items: a.max_items, pagination: !!a.pagination, rowsF, identity: () => (listing ? "" : screenPathOf(iosMap()!.tree())),
      haltOnInterruption: a.haltOnInterruption, signal });
  }

  const WALK_OPTS: Pick<IosWalkOpts, "offsetPlace" | "verifyRowOpen" | "readRetrySpanMs" | "readRetryMs"> = {
    offsetPlace: true,
    ...(verifyRowOpen ? {} : { verifyRowOpen: false }),
    ...(readRetrySpanMs !== undefined ? { readRetrySpanMs } : {}),
    ...(readRetryMs !== undefined ? { readRetryMs } : {}),
  };
  const profileOf = (signal?: AbortSignal) => engine.profile(signal).catch((e: unknown) => { if (e instanceof DeviceProfileRefusal) return null; throw e; });

  async function sendThroughEngine(
    verb: string,
    params: Record<string, unknown>,
    signal: AbortSignal | undefined,
    stoppedText: string,
  ): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; error: string }> {
    try {
      const opts = {
        raw: true as const,
        capture: false as const,
        reply: true as const,
        ...(verb !== "tap" ? { sendGateSkip: "mechanical" as const } : {}),
        signal,
      };
      const res = verb === "tap"
        ? await engine.tap({ x: Number(params.x), y: Number(params.y), ...opts })
        : verb === "swipe"
          ? await engine.swipe({ ...params, ...opts })
          : verb === "back"
            ? await engine.back(opts)
            : null;
      if (!res) {
        const map = iosMap();
        if (map) {
          const r = await map.walk(verb, params, signal);
          return r.ok ? r : { ok: false, error: r.error };
        }
        return { ok: false, error: `unsupported crawl verb ${verb}` };
      }
      if (!res.ok) return { ok: false, error: res.error ?? `${verb} failed` };
      const body = Guard.IsObjectNotArray(res.reply) ? res.reply : {};
      return { ok: true, body };
    } catch (e) {
      if (e instanceof InteractStoppedError || signal?.aborted) return { ok: false, error: stoppedText };
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  function switchableWalkIo(
    treeIo: IosWalkIo,
    makeShotIo: () => Promise<IosWalkIo | { error: string }>,
  ): IosWalkIo {
    let active = treeIo;
    return {
      ...treeIo,
      size: () => active.size(),
      read: (fresh, readSignal) => active.read(fresh, readSignal),
      shot: (after) => active.shot(after),
      ...(treeIo.frameAfter ? { frameAfter: (placed) => (active.frameAfter ? active.frameAfter(placed) : Promise.resolve(null)) } : {}),
      send: (verb, params, label, sendSignal) => (sendSignal !== undefined
        ? active.send(verb, params, label, sendSignal)
        : label === undefined ? active.send(verb, params) : active.send(verb, params, label)),
      sleep: (ms) => active.sleep(ms),
      checker: (purpose, images, questions) => active.checker(purpose, images, questions),
      ...(treeIo.blocker ? { blocker: (full) => active.blocker?.(full) ?? null } : {}),
      ...(treeIo.popup ? { popup: { look: (r) => active.popup!.look(r) } } : {}),
      halt: () => active.halt(),
      ...(treeIo.app ? { app: () => active.app!() } : {}),
      texts: (tree) => active.texts(tree),
      topTap: (full) => active.topTap(full),
      progress: (mapped) => active.progress(mapped),
      ...(treeIo.crop ? { crop: (image, frames, mayContinue) => active.crop!(image, frames, mayContinue) } : {}),
      ...(treeIo.keep ? { keep: (image, label) => active.keep!(image, label) } : {}),
      ...(treeIo.edgeBack ? { edgeBack: () => active.edgeBack!() } : {}),
      ...(treeIo.sheetDismiss ? { sheetDismiss: () => active.sheetDismiss!() } : {}),
      switchToShot: async () => {
        const built = await makeShotIo();
        if ("error" in built) return null;
        const prev = active;
        active = built;
        return {
          patch: {
            fromShot: true,
            platform: built.platform,
            ...(built.catchFlick ? { catchFlick: built.catchFlick } : {}),
            ...(built.pageMotion ? { pageMotion: built.pageMotion } : {}),
          },
          restore: () => { active = prev; },
        };
      },
    };
  }

  /** The iPhone list walk's io (crawl's), or why the walk cannot run on this phone. Nothing is sent to the phone
   *  before it is returned but the driver's list_rows probe, and not that when `fromShot` reads the screen from screenshots.
   *  `frontApp` names a listing read's app (none: the read names no app). */
  async function iosWalkIo(signal: AbortSignal | undefined, t0: number, onUpdate?: MapUpdate,
    fromShot?: typeof shotListing, frontApp?: () => Promise<string>, allowShotFallback = true): Promise<IosWalkIo | { error: string }> {
    if (!iosMap()) return { error: "crawl is not available on this phone. Nothing was done." };
    const chk = checker();
    if ("problem" in chk) {
      if (chk.treeOnly) return { error: "crawl on an iPhone judges each page it opens on the screenshot, and this session reads the accessibility tree only (read mode tree): crawl it with read hybrid or screen. Nothing was done." };
      console.warn(`[crawl] iPhone crawl refused: ${chk.problem}`);
      return { error: "crawl on the iPhone is not set up on this service (its screen checker is not configured): report this to the operator. Nothing was done." };
    }
    if (screenshotsBlocked()) return { error: "crawl on the iPhone judges screenshots, which are briefly unavailable while a secure entry is being requested. Nothing was done." };
    const probe = fromShot ? { ok: true as const } : await iosMap()!.walk("list_rows", {}, signal);
    if (!probe.ok && probe.unsupported) {
      return { error: "crawl needs a newer Lusor app for this iPhone: update Lusor on the Mac, then call crawl again. Nothing was done." };
    }
    let progressAt = Date.now();
    const deadline = config.recording_max_duration_secs > 0 ? recordingBudgetDeadlineMs : null;
    const STOPPED = "stopped (the run was stopped)";
    const map = iosMap()!;
    const prof = await profileOf(signal);
    const scrollCapability = prof?.scrollCapability;
    const catchFlick = !!fromShot && scrollCapability === "caught_flick";
    let noCatch = false;
    let seen: ListingView | null = null;
    const sizes = new WeakMap<JevImage, { width: number; height: number }>();
    const ask = (purpose: string, images: JevImage[] | Record<string, JevImage> | JevText, questions: Record<string, JevQuestion>, o?: { partial?: boolean; signal?: AbortSignal }) => {
      const { signal: extraSignal, ...rest } = o ?? {};
      return chk.ask(purpose, images, questions, { signal: combineSignals(signal, extraSignal), logFields: { session_id: config.session_id },
        mayDispatch: () => !screenshotsBlocked(), ...rest });
    };
    const lines = lineChecker(
      (purpose, images, questions, readSignal) => ask(purpose, images, questions, readSignal ? { signal: readSignal } : undefined),
      (image, frames, readSignal) => cropFrames(image, frames, seen?.size ?? map.size(), () => !screenshotsBlocked() && !combineSignals(signal, readSignal)?.aborted),
      "ios",
    );
    const look = interruptionLook({ ask }, popupAnswers);
    const screen = fromShot && (async (fresh: boolean | "verified" = false, readSignal?: AbortSignal): Promise<ListingView | { error: string }> => {
      const readT0 = Date.now();
      const eff = combineSignals(signal, readSignal);
      if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
      const v = await fromShot(eff, fresh);
      if ("error" in v) return { error: eff?.aborted ? readAbortError(signal, readSignal, STOPPED, readT0) : cut(v.error, 200, "") };
      seen = v;
      return v;
    });
    const walkIo: IosWalkIo = {
      ...(signal ? { signal } : {}),
      size: () => seen?.size ?? map.size(),
      read: async (fresh, readSignal) => {
        const readT0 = Date.now();
        const eff = combineSignals(signal, readSignal);
        if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
        if (screen) {
          const v = await screen(fresh, readSignal);
          if ("error" in v) return v;
          if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          sizes.set(v.shot, v.size);
          const covered = await look({ shot: v.shot, size: v.size }).then((s) => s !== null && "banner" in s);
          if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          const kinds = covered ? () => undefined : await lines(v, readSignal).catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }));
          if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          if ("error" in kinds) return { error: `which lines are rows could not be told: ${cut(kinds.error, 200, "")}` };
          const full = listingTree(v, kinds);
          const app = frontApp ? await frontApp() : "";
          if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          return { tree: full, full, app, shot: v.shot, ...(v.still ? { still: true as const } : {}) };
        }
        const readTreeStep = async (takeReused?: (expectedSeq: number) => JevImage | null): Promise<IosRead | { error: string }> => {
          let readResult;
          try {
            readResult = await engine.read({ fresh: true, raw: true, discloseRefs: false, signal: eff });
          } catch (e) {
            if (signal?.aborted) return { error: STOPPED };
            if (readSignal?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
            return { error: e instanceof InteractStoppedError ? STOPPED : cut(e instanceof Error ? e.message : String(e), 200, "") };
          }
          if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          const read = readResult.screen;
          const pair = read.pairSnapshot as IosFullSnapshot | undefined;
          const areas = pair ? (read.details?.areas as IosScrollAreas | undefined) : undefined;
          const reusedShot = pair && fresh !== "verified" && takeReused && !screenshotsBlocked()
            ? takeReused(readResult.mutationSeq)
            : null;
          let snap: IosFullSnapshot | null;
          if (pair) {
            snap = pair;
          } else {
            try {
              snap = await map.snapshot(eff);
            } catch (e) {
              if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
              return { error: cut(e instanceof Error ? e.message : String(e), 200, "") };
            }
            if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          }
          return snap ? {
            tree: read.tree ?? read.text,
            full: snap.tree,
            app: snap.application ?? "",
            ...(reusedShot ? { shot: reusedShot } : {}),
            ...(areas ? { span: (rect) => pairedScrollSpan(areas, snap.tree, rect), word: (rect) => pairedScrollWord(areas, snap.tree, rect) } : {}),
          } : { error: "the phone's complete read failed" };
        };
        return map.withReadShot
          ? map.withReadShot(readTreeStep, { parallelFresh: fresh !== "verified" })
          : readTreeStep();
      },
      shot: screen ? async () => { const v = await screen(); return "error" in v ? v : v.shot; } : (after) => map.shot(signal, after),
      ...(frameAfter ? { frameAfter: (placed: JevImage) => frameAfter(placed, signal) } : {}),
      send: async (verb, params, label, sendSignal) => {
        if (noCatch) return { ok: false, error: IOS_NO_CATCH, fatal: true };
        appMap.noteStep(appMapAction(verb, params, label ? egress.project(label) : ""));
        const r = await sendThroughEngine(verb, params, combineSignals(signal, sendSignal), STOPPED);
        if (scrollCapability === "caught_flick" && verb === "swipe" && params.catch_after_ms !== undefined && r.ok && typeof findKey(r.body, "catch_check_ms") !== "number") {
          noCatch = true;
          return { ok: false, error: IOS_NO_CATCH, fatal: true };
        }
        return r;
      },
      sleep: (ms) => sleepWithAbort(ms * waitScale, signal),
      checker: ask,
      popup: {
        look: async (r) => {
          if (r.shot) return look({ shot: r.shot, size: sizes.get(r.shot) ?? seen?.size ?? map.size() });
          const s = await map.shot(signal);
          if ("error" in s) return noFrame(s.error);
          const seenNow = await look({ shot: s, size: map.size() });
          if (seenNow === null && !screenshotsBlocked()) r.shot = s;
          return seenNow;
        },
      },
      halt: () => {
        if (signal?.aborted) return STOPPED;
        if (noCatch) return IOS_NO_CATCH;
        if (Date.now() - progressAt > MAP_STALL_MS) return `stalled (no new item mapped for ${MAP_STALL_MS / 1000} s)`;
        if (deadline !== null && Date.now() > deadline - MAP_AGENT_RESERVE_MS) return "the session's time is nearly up (2 min are left for the agent)";
        return null;
      },
      texts: (tree) => screenTexts(tree, true),
      topTap: (full) => iosStatusBarTapPoint(full, seen?.size ?? map.size()),
      crop: (image, frames, mayContinue) => cropFrames(image, frames, seen?.size ?? map.size(), () => !screenshotsBlocked() && mayContinue()),
      keep: keepMapShot,
      edgeBack: () => iosEdgeBack(seen?.size ?? map.size()),
      sheetDismiss: () => iosSheetDismiss(seen?.size ?? map.size()),
      ...(screen ? { fromShot: true } : {}),
      ...(scrollCapability ? { scrollCapability } : {}),
      ...(catchFlick ? { catchFlick: true as const } : {}),
      progress: (n) => { progressAt = Date.now(); onUpdate?.({ content: [{ type: "text", text: `crawl: ${n} rows (${Math.round((Date.now() - t0) / 1000)} s)` }], details: { mapped: n } }); },
    };
    if (allowShotFallback && !fromShot && shotListing) {
      return switchableWalkIo(walkIo, () => iosWalkIo(signal, t0, onUpdate, shotListing, frontApp, false));
    }
    return walkIo;
  }

  const NO_START_APP_PAGE_CUT = "no_app: the walk's start app was not established, so the opened page was not read";

  const pageText = async (row: { name: string; app?: string }, o: { haltOnInterruption: boolean; notes: string[]; signal?: AbortSignal }): Promise<PageText | { needsHelp: string } | { popupUnsure: string } | string> => {
    try {
      const r = await pageReader!(row, o);
      return { details: r.lines, cut: r.reachedEnd ? "" : `the page's end was not reached in ${r.screens} screens`, moved: r.screens > 1 };
    } catch (e) {
      if (o.signal?.aborted) return "stopped (the run was stopped)";
      if (e instanceof InterruptionStop) return e.unsure ? { popupUnsure: e.message } : e.person ? { needsHelp: e.message } : e.message;
      const reason = cut(e instanceof Error ? e.message : String(e), 160, "");
      if (/^(?:wrong_app|no_app):/u.test(reason)) return { details: [], cut: `the page could not be read (${reason})`, moved: false };
      return { cut: `the page could not be read (${reason})`, moved: true };
    }
  };

  async function runWalk(base: IosWalkIo, a: { levels: number; from?: Resume; max_items?: number; pagination: boolean; rowsF: RowsFilter | undefined;
    identity: () => string; haltOnInterruption: boolean; signal: AbortSignal | undefined }): Promise<MapOutput> {
    const { levels, rowsF } = a;
    const earlier = a.from && lastMap?.list === a.from.handle.list ? lastMap : null;
    if (a.from?.mode === "continue" && rowsF?.repeated) return { error: "rows {repeated} walks the whole list first, so it cannot continue in place: call crawl with resume \"startOver\". Nothing was done." };
    if (a.from?.mode === "continue" && !earlier?.stop) return { error: `${CONTINUE_UNPROVEN}: this session holds no stop of that list to compare the screen with: call crawl with resume "startOver" or "goto". Nothing was done.` };
    let proving = a.from?.mode === "continue";
    const from: WalkFrom | undefined = a.from && { mode: a.from.mode, handle: a.from.handle, rows: earlier?.names ?? [], ...(earlier?.stop ? { stop: earlier.stop } : {}), proven: () => { proving = false; } };
    const maxLast = a.max_items ? (a.from?.handle.at ?? 1) + a.max_items - 1 : Infinity;
    let repeated: Set<string> | undefined, census: Map<string, number> | undefined;
    const preNotes: string[] = [];
    const needsWalkApp = Boolean(pageReader && levels >= 2 && base.app);
    const walkApp = needsWalkApp ? (await base.app!()).trim() : "";
    const page = pageReader
      ? needsWalkApp && !walkApp
        ? async (): Promise<PageText> => ({ details: [], cut: NO_START_APP_PAGE_CUT, moved: false })
        : (row: { name: string }) => pageText({ name: row.name, ...(walkApp ? { app: walkApp } : {}) },
            { haltOnInterruption: a.haltOnInterruption, notes: preNotes, ...(a.signal ? { signal: a.signal } : {}) })
      : undefined;
    const io = interruptionIo(page ? { ...base, page } : base, () => proving || a.haltOnInterruption, preNotes);
    const nameCounts = (its: ReadonlyArray<{ header?: string; carousel?: number; name?: string }>) => {
      const n = new Map<string, number>();
      for (const it of its) if (it.header === undefined && it.carousel === undefined && it.name) n.set(normTitle(it.name), (n.get(normTitle(it.name)) ?? 0) + 1);
      return n;
    };
    if (rowsF?.repeated) {
      const w1 = await walkIosList(io, { levels: 1, maxLast: Infinity, pagination: a.pagination, childCap: MAP_CHILD_CAP, ...WALK_OPTS });
      if ("error" in w1) return walkError(w1);
      if (w1.stopped || !w1.endProven || !w1.topProven) return { error: `rows {repeated}: the first pass (the list only) did not map the whole list (${w1.stopped?.reason ?? "its top or end is not proven"}), so which rows repeat is not proven. Nothing was opened.` };
      const n = census = nameCounts(w1.items);
      repeated = new Set([...n].filter(([, k]) => k > 1).map(([nm]) => nm));
      preNotes.push(`rows {repeated}: a first pass mapped the whole list (${w1.items.length} rows); names shown by more than one row: ${repeated.size ? [...repeated].map((x) => `${JSON.stringify(x)} x${n.get(x)}`).join(", ") : "none"}`);
    }
    const select = rowsF?.contains === undefined && rowsF?.checked === undefined && !repeated ? undefined : (text: string, name: string, live?: { checked?: boolean }) =>
      repeated && !repeated.has(normTitle(name)) ? `${ROWS_SKIP} (no other row of the list shows its name)`
        : rowsF?.contains !== undefined && !hasAnyWords(text, rowsF.contains) ? `${ROWS_SKIP} (its text does not contain ${JSON.stringify(rowsF.contains)})`
        : rowsF?.checked === undefined || !live ? null
        : live.checked === undefined ? `${ROWS_SKIP} (it shows no checked state)`
        : live.checked !== rowsF.checked ? `${ROWS_SKIP} (it is ${live.checked ? "checked" : "unchecked"})` : null;
    const w = await walkIosList(io, { levels, ...(from ? { from } : {}), maxLast, pagination: a.pagination, childCap: MAP_CHILD_CAP, ...WALK_OPTS, select });
    if ("error" in w) return walkError(w);
    if (census && !w.stopped && w.endProven && !w.cutShort) {
      const now = nameCounts(w.all);
      const moved = [...new Set([...census.keys(), ...now.keys()])].filter((k) => (census!.get(k) ?? 0) !== (now.get(k) ?? 0));
      if (moved.length) {
        const at = w.all.find((it) => it.name && moved.includes(normTitle(it.name)))?.pos ?? 1;
        w.stopped = { at, reason: `rows {repeated}: the list changed between the first pass and the opening walk (${moved.slice(0, 5).map((k) => `${JSON.stringify(k)} ${census!.get(k) ?? 0} -> ${now.get(k) ?? 0}`).join(", ")}): which rows repeat is not proven, call crawl again` };
      }
    }
    const usedShot = Boolean(io.fromShot || w.fromShot);
    const idPrefix = usedShot ? "" : a.identity();
    mapCallKey = `walk:${w.title || w.listId || w.listKey}`;
    mapListIdentity = w.title ? idPrefix || w.title : [idPrefix, w.listId].filter(Boolean).join(" ");
    mapListAppendOnly = !w.title && !!w.listId;
    mapRowKeys = new Map(w.items.flatMap((it) => (it.row_key ? [[it.pos, it.row_key] as const] : [])));
    const first = w.resumed?.at ?? a.from?.handle.at ?? 1;
    const list = a.from?.handle.list ?? `app://${rowSlug(w.title || mapListIdentity || w.listKey || "list")}`;
    const names = w.all.map((it) => it.name ?? it.text);
    const handleOf = (pos: number) => formatHandle(handleAt(list, names, pos - 1));
    const notes = [...preNotes, ...w.notes];
    const parts = w.items.flatMap((it) => it.details ? [it.details] : []);
    const chrome = chromeLabels(parts), titles = barTitles(parts), common = commonTexts(parts), labels = labelScreens(parts);
    const itemAt = new Map<number, number>();
    const fresh: MapItem[] = w.items.map(({ details, at, row_key: _rk, name: _nm, ...it }) => {
      if (at !== undefined) itemAt.set(it.pos, at);
      if (it.header !== undefined) return { id: "", pos: it.pos, page: it.page, text: it.text, header: it.header };
      if (!details) return { id: "", ...it, handle: handleOf(it.pos) };
      const inc = it.details_incomplete || addsNothing(details, it.text.split(" | "), common, labels);
      return { id: "", ...it, details: itemDetails(details, chrome, titles), ...(inc ? { details_incomplete: true as const } : {}), handle: handleOf(it.pos) };
    });
    const items = [...(earlier?.items.filter((it) => it.pos < first) ?? []), ...fresh];
    const pagesOf = (its: readonly MapItem[]) => {
      const out: MapPage[] = [];
      for (const { page: pg, id: _id, header, ...x } of its) {
        const g = out[out.length - 1];
        const it = header !== undefined ? { pos: x.pos, header } : x;
        if (g && g.page === pg) g.items.push(it); else out.push({ page: pg, items: [it] });
      }
      return out;
    };
    const pagesOut = pagesOf(items);
    const N = w.total;
    const last = Math.min(N, maxLast);
    const cutShort = w.cutShort || (w.endProven && maxLast < N);
    const headers = items.filter((it) => it.header !== undefined);
    if (headers.length) notes.push(`section headers, not opened: ${headers.map((h) => JSON.stringify(h.header)).join(", ")}`);
    if (w.carouselsTotal) notes.push(`${w.carouselsTotal} carousel row${w.carouselsTotal > 1 ? "s" : ""} not opened: each scrolls sideways through several cards, so it is not counted as an item (its texts are listed)`);
    if (levels >= 2 && parts.length) notes.push("each item's page is read to its end (scrolled by swipes) before Back");
    if (w.pageCuts.length) notes.push(`pages that may lack part: ${w.pageCuts.join("; ")}`);
    if (w.untitled) notes.push(`${w.untitled} item page${w.untitled > 1 ? "s have" : " has"} no title: the screen checker confirmed ${w.untitled > 1 ? "them" : "it"} as the row's page`);
    const done = (pos: number) => items.some((it) => it.pos === pos && (it.header !== undefined || it.details !== undefined || it.skipped !== undefined || levels < 2));
    const undone = w.stopped ? items.map((it) => it.pos).filter((q) => q >= first && !done(q)) : [];
    const resumeAt = w.stopped ? Math.min(undone[0] ?? w.stopped.at, w.stopped.at) : undefined;
    const nextPos = w.stopped ? resumeAt! : cutShort ? last + 1 : !w.endProven ? N + 1 : null;
    const resumes: ResumeMark[] = [...(earlier?.resumes ?? []), ...(w.resumed ? [{ ...w.resumed, when: new Date().toISOString() }] : [])];
    lastMap = { list, names, items, resumes, ...(w.stopPoint ? { stop: { window: w.stopPoint.window, frame: w.stopPoint.frame, app: w.stopPoint.app } } : {}) };
    const complete = !w.stopped && !w.itemOpen && w.endProven && w.topProven && !cutShort;
    const groups = levels >= 2 ? identicalGroups(items.map((g) => ({ ...g, id: String(g.pos) }))) : [];
    const withDetails = items.filter((g) => g.details !== undefined).length;
    return {
      list: w.title || mapListIdentity || "list", walk: "screen",
      count: N - w.headersTotal - w.carouselsTotal, ...(w.headersTotal ? { headers: w.headersTotal } : {}), ...(w.carouselsTotal ? { carousels: w.carouselsTotal } : {}), ...(w.topProven ? {} : { top_proven: false }), end_proven: w.endProven,
      end: w.endProven ? (usedShot ? "proven: a swipe down moved nothing on the screenshots" : io.platform?.positions ? (w.swipes === 0 ? "proven by the read: the list cannot scroll either way and every row it has is on the screen (no swipe)" : "proven: a swipe down moved nothing and the list says it cannot scroll further") : "proven: a swipe down showed no new row (the screen checker's count confirms it)") : cutShort ? `not reached: max_items stopped the map at item ${last}` : "not proven",
      levels: w.levelsDone, ...(w.levelsDone < levels ? { levels_asked: levels } : {}), range: [first, last],
      pages: pagesOut,
      ...(earlier ? { new_pages: pagesOf(fresh) } : {}),
      ...(resumes.length ? { resumes } : {}),
      ...(levels >= 2 ? { identical_groups: groups.map((g) => ({ keep: { pos: g.keep.pos }, extras: g.extras.map((x) => ({ pos: x.pos })) })),
        identical_note: `${withDetails} items' details captured; ${groups.length ? "each group: keep one, the extras are exact copies of it; " : ""}only complete captured items are compared` } : {}),
      ids: "an item is its position from the list's top (pos); the iPhone list walk has no element IDs",
      ...(w.stopped ? { stopped_at: w.stopped.at, reason: w.stopped.reason } : {}),
      ...(w.needsHelp ? { needs_help: true } : {}),
      ...(w.itemOpen ? { item_screen_open: true } : {}),
      ...(w.afterBackUnknown && w.stopped ? { after_back_unknown: true } : {}),
      next: nextPos === null ? null : handleOf(nextPos),
      ...(complete && last === N ? { after_your_changes: config.verify_work ? MAP_AFTER_CHANGES_ON : MAP_AFTER_CHANGES_OFF } : {}),
      notes: [...notes, MAP_SNAPSHOT_NOTE],
      ...(w.perItem.length ? { opened: w.perItem.length, ms_per_item: Math.round(w.perItem.reduce((x, y) => x + y, 0) / w.perItem.length) } : {}),
      ...(itemAt.size ? { item_at: Object.fromEntries(itemAt) } : {}),
      timing: { calls: w.calls, pages: w.pages, swipes: w.swipes, backs: w.backs, checks: w.jevCalls },
      ...(w.shotsKept ? { screenshots_kept: w.shotsKept, screenshot_ids: w.shotIds } : {}),
      ...(w.trace ? { walk_trace: w.trace } : {}),
    };
  }

  const walkError = (w: { error: string; needsHelp?: true }): MapOutput => (w.needsHelp ? { error: w.error, needs_help: true } : { error: w.error });

  const ANDROID_KEYBOARD_UP = "the keyboard is up";

  const ANDROID_NO_CATCH = "the device ran the walk's list swipe without saying how its catch ran (no catch_gap_ms or catch_skipped in its reply, though it advertises swipe_catch_schema 2): the walk stopped after that swipe; what it mapped is placed by the screenshots";

  async function crawlAndroidWalk(a: WalkRequest, signal: AbortSignal | undefined, t0: number, onUpdate?: MapUpdate): Promise<MapOutput> {
    const listing = await walkListing(signal);
    const chk = checker();
    const refused = a.levels >= 3 ? "levels 3 is not available on Android: call crawl with levels 2; to map the rows on an item's page, open the item and call crawl there"
      : listing && a.rowsF?.checked !== undefined ? "rows {checked} reads each row's checkbox from the accessibility tree, which this session never reads (it reads the screen from screenshots): call crawl with rows {contains} or no rows filter"
      : "problem" in chk && chk.treeOnly && a.levels >= 2 ? "opening rows (levels 2) judges each page on the screenshot, and this session reads the accessibility tree only (read mode tree): call crawl with levels 1 to list the rows"
      : null;
    if (refused) return { error: `${refused}. Nothing was done.` };
    const io = await androidWalkIo(signal, t0, onUpdate, listing, a.rowsF?.checked === undefined);
    if ("error" in io) return { error: `${io.error}. Nothing was done.` };
    const out = await runWalk(io, { levels: a.levels, from: a.from, max_items: a.max_items, pagination: !!a.pagination, rowsF: a.rowsF, identity: () => "", haltOnInterruption: a.haltOnInterruption, signal });
    if (typeof out.error === "string") return { error: out.error, ...(out.needs_help ? { needs_help: true } : {}) };
    return { ...out, ids: "an item is its position from the list's top (pos); the list walk has no element IDs" };
  }

  /** The Android list walk's io (crawl's), or why the walk cannot run on this phone.
   *  With `fromShot` the screen is read from screenshots instead, and each read's app
   *  is the one the phone reports in front. Nothing is sent to the phone before the io is returned. */
  async function androidWalkIo(signal: AbortSignal | undefined, t0: number, onUpdate?: MapUpdate,
    fromShot?: typeof shotListing, allowShotFallback = true): Promise<IosWalkIo | { error: string }> {
    const chk = checker();
    if ("problem" in chk && !chk.treeOnly) {
      console.warn(`[crawl] Android crawl refused: ${chk.problem}`);
      return { error: "crawl on Android is not set up on this service (its screen checker is not configured): report this to the operator" };
    }
    const noChecker = "problem" in chk;
    if (screenshotsBlocked()) return { error: "crawl judges screenshots, which are briefly unavailable while a secure entry is being requested: finish the secure entry, then call crawl again" };
    const prof = await profileOf(signal), can = prof?.scrollCapability ?? null, drag = prof?.slowDragMs;
    if (can !== "caught_flick" && drag === undefined) return { error: `this phone's Lusor app is too old for crawl (it does not advertise the guarded caught flick, swipe_catch_schema 2, that crawl moves lists with${can ? `; it plays ${can.replace("_", " ")}` : ""}): update the Lusor app on this phone, then call crawl again` };
    let k = 1, W = 0, H = 0, noCatch = false, progressAt = Date.now();
    const deadline = config.recording_max_duration_secs > 0 ? recordingBudgetDeadlineMs : null;
    const STOPPED = "stopped (the run was stopped)";
    const blockers = new Map<string, string | null>();
    const popups = new Map<string, Popup | null>();
    const ask = (purpose: string, images: JevImage[] | Record<string, JevImage> | JevText, questions: Record<string, JevQuestion>, o?: { partial?: boolean; signal?: AbortSignal }) => {
      if ("problem" in chk) return Promise.reject(new Error(chk.problem));
      const { signal: extraSignal, ...rest } = o ?? {};
      return chk.ask(purpose, images, questions, { signal: combineSignals(signal, extraSignal), logFields: { session_id: config.session_id },
        mayDispatch: () => !screenshotsBlocked(), ...rest });
    };
    const look = interruptionLook({ ask }, popupAnswers);
    const scale = (p: Record<string, unknown>) => Object.fromEntries(Object.entries(p).map(([key, v]) =>
      [key, /^(?:x|y|startX|startY|endX|endY)$/.test(key) && typeof v === "number" ? Math.round(v * k) : v]));
    const views = new Map<string, ListingView>();
    const restTops = new Map<string, RestTop>();
    const lines = lineChecker(
      (purpose, images, questions, readSignal) => ask(purpose, images, questions, readSignal ? { signal: readSignal } : undefined),
      (image, frames, readSignal) => cropFrames(image, frames, { width: W, height: H }, () => !screenshotsBlocked() && !combineSignals(signal, readSignal)?.aborted),
      "android",
    );
    const frontApp = (readSignal?: AbortSignal) => foregroundApp(combineSignals(signal, readSignal)).then(foregroundId, (e: unknown) => { if (signal?.aborted) throw e; return ""; });
    let move: { open: PageMotion | null; px: number | null; request: Omit<PageMotionRequest, "beforeMs">; moved: WeakMap<JevImage, number | null> } | null = null;
    const motionSignal = () => (signal ? AbortSignal.any([signal, AbortSignal.timeout(MOTION_MS)]) : AbortSignal.timeout(MOTION_MS));
    const openMotion = async (request: Omit<PageMotionRequest, "beforeMs">): Promise<PageMotion | null> => {
      try {
        const m = await pageMotion!({ ...request, beforeMs: Date.now() }, motionSignal());
        if (!("error" in m)) return m;
        console.log(`[crawl] frame tracker not used for this move: ${cut(m.error, 200, "")}`);
      } catch (e) {
        if (signal?.aborted) throw e;
        console.log(`[crawl] frame tracker not used for this move: ${cut(e instanceof Error ? e.message : String(e), 200, "")}`);
      }
      return null;
    };
    const measureRead = async (shot: JevImage): Promise<void> => {
      const m = move;
      if (!m) return;
      const at = Date.now(), open = m.open;
      m.open = null;
      let px: number | null = null;
      if (open && m.px !== null) {
        const r = await open.measure(at, motionSignal()).catch((e: unknown) => { if (signal?.aborted) throw e; return { px: null, detail: e instanceof Error ? e.message : String(e) }; });
        px = r.px;
        console.log(`[crawl] frame tracker: ${px === null ? "not measured" : `${px.toFixed(1)} px`} (${cut(r.detail, 160, "")})`);
      }
      m.px = px === null ? null : m.px! + px;
      m.moved.set(shot, m.px);
      if (m.px !== null && move === m) m.open = await openMotion(m.request);
    };
    const walkIo: IosWalkIo = {
      ...(signal ? { signal } : {}),
      ...(fromShot && pageMotion ? { pageMotion: async (_before: JevImage, area: ListArea) => {
        const band = motionBand(area, k);
        const open = band && (await openMotion(band));
        if (!open || !band) return null;
        const m = { open, px: 0, request: band, moved: new WeakMap<JevImage, number | null>() };
        move = m;
        return {
          measure: async (after: JevImage | undefined) => { const px = after && m.moved.get(after); return typeof px === "number" ? { d: px / k, tol: 1, dc: 0, ctol: 1 } : null; },
          close: () => { if (move === m) move = null; },
        };
      } } : {}),
      platform: fromShot ? androidListingTree((full, row) => { const v = views.get(full); return v ? listingRowDoubt(v, row) : "the read is not known"; }) : ANDROID_TREE,
      size: () => ({ width: W, height: H }),
      app: frontApp,
      read: async (fresh, readSignal) => {
        const readT0 = Date.now();
        const eff = combineSignals(signal, readSignal);
        if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
        if (fromShot) {
          const [px, app] = await Promise.all([fromShot(eff, fresh), frontApp(readSignal)]);
          if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          if ("error" in px) return { error: cut(px.error, 200, "") };
          k = androidUnit(px.size.width, px.size.height);
          const read = androidListingView(px, k);
          W = read.size.width; H = read.size.height;
          const [kinds] = await Promise.all([lines(read, readSignal).catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) })), measureRead(px.shot)]);
          if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          if ("error" in kinds) return { error: `which lines are rows could not be told: ${cut(kinds.error, 200, "")}` };
          const rest = restTops.get(read.title), top = rest === undefined ? listRowsTop(read, kinds, "android") : null;
          if (top !== null) restTops.set(read.title, top);
          const v = rest === undefined || read.areaStart !== undefined ? read : { ...read, restTop: rest };
          const full = listingTree(v, kinds, "android");
          if (views.size > 8) views.clear();
          views.set(full, v);
          return { tree: full, full, app, shot: px.shot, ...(px.still ? { still: true as const } : {}) };
        }
        let read;
        try {
          read = (await engine.read({ fresh: true, raw: true, discloseRefs: false, signal: eff })).screen;
        } catch (e) {
          if (signal?.aborted) return { error: STOPPED };
          if (readSignal?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
          return { error: e instanceof InteractStoppedError ? STOPPED : cut(e instanceof Error ? e.message : String(e), 200, "") };
        }
        if (eff?.aborted) return { error: readAbortError(signal, readSignal, STOPPED, readT0) };
        if (!(read.size.width > 0 && read.size.height > 0)) return { error: "the read did not say the screen's size" };
        k = androidUnit(read.size.width, read.size.height);
        W = read.size.width / k; H = read.size.height / k;
        const tree = read.tree ?? read.text;
        const full = androidWalkFull(lastCaptureNodes(), k);
        if (noChecker) {
          if (blockers.size > 8) { blockers.clear(); popups.clear(); }
          blockers.set(full, declaredDialog(tree) ? "a dialog is open" : keyboardRect(lastCaptureKeyboard(), lastCaptureSize()) ? ANDROID_KEYBOARD_UP : null);
          popups.set(full, androidTreePopup(tree, k));
        }
        return { tree, full, app: "" };
      },
      shot: fromShot ? async () => { const v = await fromShot(signal); return "error" in v ? v : v.shot; } : noChecker ? async () => ({ error: TREE_READS_NO_PICTURE }) : (after) => mapShot(signal, after),
      ...(frameAfter && !noChecker ? { frameAfter: (placed: JevImage) => frameAfter(placed, signal) } : {}),
      send: async (verb, params, label, sendSignal) => {
        if (noCatch) return { ok: false, error: ANDROID_NO_CATCH };
        appMap.noteStep(appMapAction(verb, params, label ? egress.project(label) : ""));
        const { catch_after_ms: catchAfter, catch_hold_ms: _hold, ...plain } = params;
        const flick = catchAfter !== undefined && drag === undefined;
        const wire = flick ? { ...scale(params), catch_back_px: ANDROID_CATCH_BACK_PX, async: true, stealth: false }
          : catchAfter !== undefined ? { ...scale(plain), durationMs: drag, stealth: false } : scale(params);
        const r = await sendThroughEngine(verb, wire, combineSignals(signal, sendSignal), STOPPED);
        if (!r.ok) return r;
        if (flick && !/"catch_(?:gap_ms|skipped)"/.test(JSON.stringify(r.body))) { noCatch = true; return { ok: false, error: ANDROID_NO_CATCH }; }
        return r;
      },
      sleep: (ms) => sleepWithAbort(ms * waitScale, signal),
      checker: ask,
      ...(noChecker ? { blocker: (full: string) => blockers.get(full) ?? null } : {}),
      popup: {
        look: async (r) => {
          if (noChecker) { const p = popups.get(r.full); return p ? treeInterruption(p) : null; }
          const size = { width: W, height: H };
          if (r.shot) return look({ shot: r.shot, size });
          const s = await mapShot(signal);
          if ("error" in s) return noFrame(s.error);
          const seenNow = await look({ shot: s, size });
          if (seenNow === null && !screenshotsBlocked()) r.shot = s;
          return seenNow;
        },
      },
      halt: () => {
        if (signal?.aborted) return STOPPED;
        if (noCatch) return ANDROID_NO_CATCH;
        if (Date.now() - progressAt > MAP_STALL_MS) return `stalled (no new item mapped for ${MAP_STALL_MS / 1000} s)`;
        if (deadline !== null && Date.now() > deadline - MAP_AGENT_RESERVE_MS) return "the session's time is nearly up (2 min are left for the agent)";
        return null;
      },
      texts: (tree) => screenTexts(tree, true),
      topTap: () => null,
      ...(noChecker ? { treeOnly: true as const } : { crop: (image: JevImage, frames: Record<string, readonly [number, number, number, number]>, mayContinue: () => boolean) =>
        cropFrames(image, frames, { width: W, height: H }, () => !screenshotsBlocked() && mayContinue()), keep: keepMapShot }),
      ...(fromShot ? { fromShot: true } : {}),
      ...(can ? { scrollCapability: can } : {}),
      ...(drag === undefined ? {} : { dragEdges: true as const, ...(noChecker ? { treeJudge: true as const } : {}) }),
      progress: (n) => { progressAt = Date.now(); onUpdate?.({ content: [{ type: "text", text: `crawl: ${n} rows (${Math.round((Date.now() - t0) / 1000)} s)` }], details: { mapped: n } }); },
    };
    if (allowShotFallback && !fromShot && !noChecker && shotListing) {
      return switchableWalkIo(walkIo, () => androidWalkIo(signal, t0, onUpdate, shotListing, false));
    }
    return walkIo;
  }

  async function runCrawlTool(p: MapParams, signal: AbortSignal | undefined, t0: number, onUpdate?: MapUpdate): Promise<MapOutput> {
    mapCallKey = null;
    mapListIdentity = "";
    mapListAppendOnly = false;
    const levels = Math.min(3, Math.max(1, p.levels ?? 1));
    const res = parseResume(p.continueFrom, p.resume);
    if ("error" in res) return { error: `${res.error}. Nothing was done.` };
    const rowsF = parseRowsFilter(p.rows);
    if (rowsF && "error" in rowsF) return { error: rowsF.error };
    if (rowsF && levels < 2) return { error: "rows chooses which rows are opened: it needs levels 2 or 3. Nothing was done." };
    const ios = config.platform === "ios";
    if (ios && !iosMap()) return { error: "crawl is not available on this phone. Nothing was done." };
    const haltOnInterruption = p.haltOnInterruption ?? haltByDefault;
    const walk = ios ? crawlIos : crawlAndroidWalk;
    return walk({ levels, max_items: p.max_items, pagination: p.pagination, from: res.from, rowsF, haltOnInterruption }, signal, t0, onUpdate);
  }

  function incompleteLine(out: MapOutput): string | null {
    const n = typeof out.count === "number" ? out.count : null;
    const next = out.next;
    const again = typeof next === "string" ? `continueFrom="${next}"` : "no continueFrom (from the list's top)";
    const iosTop = config.platform === "ios" && out.top_proven === false;
    const iosStop = config.platform === "ios" && out.stopped_at !== undefined;
    if (!out.pages || n === null || (next === null || next === undefined) && out.end_proven && !out.item_screen_open && !iosTop && !iosStop) return null;
    if (out.levels_asked && out.end_proven && !out.item_screen_open) {
      return `INCOMPLETE: level 1 only (${String(out.reason ?? "items could not be opened")}). The list map is complete; no item's contents were read.`;
    }
    const asked = out.levels_asked ?? out.levels;
    const items = out.pages.flatMap((g) => g.items).filter((it) => it.header === undefined);
    const k = asked >= 2 ? items.filter((it) => it.details !== undefined || it.skipped).length : items.length;
    const of = out.end_proven ? items.length : n;
    if (out.stopped_at === undefined && out.end_proven && k >= of && !iosTop) return null;
    if (iosTop && out.stopped_at === undefined && out.end_proven) return `INCOMPLETE: ${k}+ items mapped; the top of the list is not proven ${out.walk === "screen" ? "(swipes toward it were not confirmed by the phone, or never stopped moving it). Calling crawl again may reach the top" : "(page-ups did not move it, and on the iPhone that proves nothing). Calling crawl again would stop at the same place"}; do not decide from it as the whole list.`;
    if (out.screen_unread && out.stopped_at === undefined) return `INCOMPLETE: ${k} of ${of}+ items mapped; ${String(out.end)}. The screen could not be read: read the screen; if it is the list, call crawl again with ${again}; otherwise go back to the list.`;
    if (out.after_back_unknown || out.screen_unread) return `INCOMPLETE: ${k} of ${of}${out.end_proven ? "" : "+"} items mapped; stopped at item ${String(out.stopped_at)} (${String(out.reason)}). ${out.screen_unread ? "The screen could not be read" : "The screen after Back is unknown"}: read the screen; if it is the list (not an item screen or a dialog), call crawl again with levels ${String(asked)} and ${again}; otherwise go back to the list.`;
    if (out.back_unconfirmed) return `INCOMPLETE: ${k} of ${of}${out.end_proven ? "" : "+"} items mapped; stopped at item ${String(out.stopped_at)} (${String(out.reason)}). Back was pressed; the fast checker could not confirm the list is showing. Read the screen; if it is the list, call crawl again with levels ${String(asked)} and ${again} (carried items are kept); otherwise go back to the list first.`;
    if (out.item_screen_open) return `INCOMPLETE: ${k} of ${of}${out.end_proven ? "" : "+"} items mapped; stopped at item ${String(out.stopped_at)} (${String(out.reason)}). The item's screen is still open: go back to the list, then call crawl again with ${again}; do not decide from a partial map.`;
    if (out.retry) return `INCOMPLETE: ${k} of ${of}+ items mapped; ${String(out.reason)}. A resume would stop at the same place: call crawl again with ${String(out.retry)} to map the rows found; do not decide from a partial map.`;
    if (iosStop && (next === null || next === undefined)) return `INCOMPLETE: ${k} of ${of}${out.end_proven ? "" : "+"} items mapped; stopped at item ${String(out.stopped_at)} (${String(out.reason)}). No resume is offered on the iPhone: read the screen, and if it is the list call crawl again from its start; do not decide from a partial map.`;
    if (next === null || next === undefined) return `INCOMPLETE: ${k} of ${of}+ items mapped; ${String(out.end)}. No resume is offered: calling crawl again would stop at the same place. Check the end of the list yourself; do not decide from a partial map.`;
    return `INCOMPLETE: ${k} of ${of}${out.end_proven ? "" : "+"} items mapped. Call crawl again with ${again}; do not decide from a partial map.`;
  }

  return {
    takeResume: () => {
      const from = mapResumePending;
      mapResumePending = null;
      return from;
    },
    clearResume: () => { mapResumePending = null; },
    crawl: (spec, host, signal) => runCrawl(spec, {
      ...host,
      platform: config.platform,
      walker: async () => {
        const fromShot = host.fromShot ? shotListing : undefined;
        if (config.platform === "ios") {
          const io = await iosWalkIo(signal, Date.now(), undefined, fromShot, host.listingApp);
          return "error" in io ? io : { io, appOf: (r) => r.app, opts: WALK_OPTS };
        }
        const io = await androidWalkIo(signal, Date.now(), undefined, fromShot);
        if ("error" in io) return { error: io.error };
        return fromShot ? { io, appOf: (r) => r.app, opts: WALK_OPTS } : { io, front: (readSignal) => frontApp(combineSignals(signal, readSignal)), opts: WALK_OPTS };
      },
    }),
  };
}
