// A page counts (is returned) only once its row's insert was acknowledged. The answer lists exactly those pages for this
// run's attempt, so `GET /v1/crawl/{id}` returns the same pages.

import { appIdFor } from "@lusor/format";
import {
  appProblem, asCrawlSpec, CRAWL_LIMIT_DEFAULT, type CrawlDocument, type CrawlGate, type CrawlResult, type CrawlSpec,
} from "@lusor/local/crawl";
import { setTimeout as delay } from "node:timers/promises";
import { pastInterruptions, type InterruptionFrame, type InterruptionSeen } from "@lusor/local/interruption";
import { isVideoFormat, type ScrapeIo, type ScrapeRead, type ScrapeScreen, type ScrapeTapGuard } from "./scrape.js";
import { codedFailure } from "./task-error.js";
import { VIDEO_FEED_ADDRESSES, type WatchedVideo } from "./video-types.js";

export interface VideoPage {
  markdown: string;
  videos: WatchedVideo[];
  warning?: string;
  metadata: {
    url: string; sourceURL: string; title?: string; app?: string; unverified?: string[];
    depth: 0 | 1 | 2; screensRead: 1; reachedEnd: false; videosRead: 1; videoSecondsWatched: number; durationMs: number;
  };
}

/** The `crawl_page` event's data: one stored page of one attempt (a sidecar run). */
export interface CrawlPageData {
  attempt: string;
  index: number;
  url: string;
  depth: number;
  document: CrawlDocument | VideoPage;
}

export interface CrawlPageStore {
  redact(data: CrawlPageData): Record<string, unknown> | null;
  cap(data: Record<string, unknown>): Record<string, unknown>;
  /** Inserts one `crawl_page` row; resolves once the database acknowledged it, rejects on a failure or a timeout. */
  insert(data: Record<string, unknown>): Promise<void>;
}

/** Receives each stored page's redacted, capped row of one session's crawl in this process, where no database is configured. */
export type CrawlPageSink = (data: Record<string, unknown>) => void;

const localSinks = new Map<string, CrawlPageSink>();

/** Collects `sessionId`'s crawl pages in memory while it runs without a database; returns the call that removes the sink. */
export function registerCrawlPageSink(sessionId: string, sink: CrawlPageSink): () => void {
  localSinks.set(sessionId, sink);
  return () => {
    if (localSinks.get(sessionId) === sink) localSinks.delete(sessionId);
  };
}

export function localCrawlPageSink(sessionId: string): CrawlPageSink | undefined {
  return localSinks.get(sessionId);
}

/** The engine's `write`: true only once the page's row is stored, whole. The row is stored redacted; a row whose redaction
 *  failed, or that the size cap would cut, is never inserted: a page cut short is no page. */
export function crawlPageWriter(
  attempt: string,
  store: CrawlPageStore,
  log: (line: string) => void = console.warn,
): (index: number, document: CrawlDocument | VideoPage) => Promise<boolean> {
  return async (index, document) => {
    const data = store.redact({ attempt, index, url: document.metadata.url, depth: document.metadata.depth, document });
    if (!data || JSON.stringify(store.cap(data)) !== JSON.stringify(data)) {
      log(`[crawl] page ${index} not stored: its row could not be written whole`);
      return false;
    }
    try {
      await store.insert(data);
      return true;
    } catch (error) {
      log(`[crawl] page ${index} not stored: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

const SWIPE_FEEDS = VIDEO_FEED_ADDRESSES.map((feed) => {
  const [app, tab] = feed.slice("app://".length).split("/");
  const hosts = [app, appIdFor(app, "ios"), appIdFor(app, "android")];
  return { hosts: hosts.flatMap((h) => (h ? [h.toLowerCase()] : [])), tab };
});

/** A swipe feed a video crawl watches one video after another: a feed app's feed or feed tab, one of its profiles
 *  (`/@<handle>`) or one of its searches (`/search/<query>`). Any other address is a list or grid a video crawl opens items on. */
export function isSwipeFeedVideoAddress(url: string): boolean {
  const m = /^app:\/\/([^/?#\s]+)((?:\/[^/?#\s]*)*)$/iu.exec(url.trim());
  if (!m) return false;
  const [first, ...rest] = m[2]!.split("/").filter(Boolean);
  const feed = SWIPE_FEEDS.find((f) => f.hosts.includes(m[1]!.toLowerCase()));
  if (!feed) return false;
  if (first === undefined) return feed.tab === undefined;
  if (first.startsWith("@")) return rest.length === 0;
  if (first.toLowerCase() === "search") return rest.length === 1;
  return rest.length === 0 && first.toLowerCase() === feed.tab;
}

export interface VideoCrawlMode extends Pick<CrawlSpec, "maxDiscoveryDepth" | "haltOnInterruption" | "includePaths" | "excludePaths"> {
  /** `feed` swipes a swipe feed; `nested` opens each video item of a list or grid, watches it and goes back. */
  mode: "feed" | "nested";
  limit: number;
}

const wholeLimit = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 1 ? v : CRAWL_LIMIT_DEFAULT);

/**
 * How a video crawl's spec walks, or null when the spec is no video crawl. `maxDiscoveryDepth` 0 swipes the feed; so does a
 * swipe-feed address with no depth and no paths to filter. Any other video crawl opens the items of the list or grid its address
 * shows, at depth 1 unless the spec asks for 2. `limit` counts videos, any whole number from 1.
 */
export function videoCrawlMode(spec: unknown): VideoCrawlMode | null {
  if (!isRecord(spec) || !isRecord(spec.crawl) || !Array.isArray(spec.formats) || !spec.formats.some(isVideoFormat)) return null;
  const { limit, maxDiscoveryDepth, resume, ...rest } = spec.crawl;
  const paths = asCrawlSpec({ ...spec, formats: ["markdown"], crawl: rest })!;
  const depth = typeof maxDiscoveryDepth === "number" && Number.isInteger(maxDiscoveryDepth) && maxDiscoveryDepth >= 0
    ? Math.min(maxDiscoveryDepth, 2) : undefined;
  const filtered = paths.includePaths !== undefined || paths.excludePaths !== undefined || resume !== undefined;
  const feed = depth === 0 || (depth === undefined && !filtered && isSwipeFeedVideoAddress(paths.url));
  return {
    mode: feed ? "feed" : "nested", limit: wholeLimit(limit), maxDiscoveryDepth: feed ? 0 : depth ?? 1, haltOnInterruption: paths.haltOnInterruption,
    ...(paths.includePaths ? { includePaths: paths.includePaths } : {}), ...(paths.excludePaths ? { excludePaths: paths.excludePaths } : {}),
  };
}

function videoMarkdown(video: WatchedVideo): string {
  const rows = ([
    ["Handle", video.handle],
    ["Display name", video.displayName],
    ["Likes", video.likes],
    ["Comments", video.comments],
    ["Sound", video.audioTitle],
    ["Transcript", video.transcript],
  ] as const).flatMap(([name, value]) => (value ? [`- **${name}**: ${value}`] : []));
  return [`# ${video.handle ?? video.displayName ?? "Video"}`, ...(video.caption ? ["", video.caption] : []), ...(rows.length ? ["", ...rows] : [])].join("\n");
}

export const watchedSeconds = (ms: number) => Math.ceil(ms / 1000);

/** One watched video's page: the same document for a swipe feed's video and a list or grid item's. */
export function videoPageOf(
  video: WatchedVideo,
  at: { url: string; sourceURL: string; app?: string; depth: VideoPage["metadata"]["depth"]; unverified?: readonly string[]; warning?: string },
): VideoPage {
  const ms = video.endMs - video.startMs;
  const title = video.handle ?? video.displayName ?? undefined;
  return {
    markdown: videoMarkdown(video),
    videos: [video],
    ...(at.warning ? { warning: at.warning } : {}),
    metadata: { url: at.url, sourceURL: at.sourceURL, ...(title ? { title } : {}), ...(at.app ? { app: at.app } : {}),
      ...(at.unverified?.length ? { unverified: [...at.unverified] } : {}), depth: at.depth, screensRead: 1, reachedEnd: false, videosRead: 1,
      videoSecondsWatched: watchedSeconds(ms), durationMs: ms },
  };
}

/**
 * Stores each watched video as its own page, its frames stored first (`store`, from its first picture's number), and answers the
 * pages stored and the seconds they watched; a video whose page is not stored is an error and is not counted.
 */
export async function writeVideoPages(
  read: ScrapeRead,
  url: string,
  io: { store(page: VideoPage, firstPicture: number): Promise<VideoPage>; write(index: number, page: VideoPage): Promise<boolean>; now(): string },
): Promise<{ pages: number[]; errors: Array<{ url: string; error: string; timestamp: string }>; videoSecondsWatched: number }> {
  const videos = read.videos ?? [];
  const runNotes = (read.unverified ?? []).filter((path) => !/^videos\[\d+\]\./u.test(path));
  const pages: number[] = [];
  const errors: Array<{ url: string; error: string; timestamp: string }> = [];
  let watchedMs = 0, pictures = 0;
  for (const [index, video] of videos.entries()) {
    const prefix = `videos[${index}].`;
    const last = index === videos.length - 1;
    const unverified = [...(read.unverified ?? []).flatMap((path) => (path.startsWith(prefix) ? [`videos[0].${path.slice(prefix.length)}`] : [])),
      ...(last ? runNotes : [])];
    const ms = video.endMs - video.startMs;
    const page = videoPageOf(video, { url, sourceURL: url, ...(read.app ? { app: read.app } : {}), depth: 0, unverified,
      ...(last && read.warning ? { warning: read.warning } : {}) });
    const stored = await io.store(page, pictures);
    pictures += video.frames?.length ?? 0;
    if (await io.write(index, stored)) {
      pages.push(index);
      watchedMs += ms;
    } else {
      errors.push({ url, timestamp: io.now(), error: `not_stored: video ${index + 1} was watched but its document could not be stored, so it is not returned or billed` });
    }
  }
  return { pages, errors, videoSecondsWatched: watchedSeconds(watchedMs) };
}

export function videoCrawlAnswer(
  attempt: string,
  run: { pages: number[]; errors: Array<{ url: string; error: string; timestamp: string }>; videoSecondsWatched: number; stopped?: string },
  task: { scrapeId: string; url: string },
) {
  return {
    crawl: { attempt, pages: run.pages, errors: run.errors, robotsBlocked: [], videoSecondsWatched: run.videoSecondsWatched,
      stopped: run.stopped ? { url: task.url, error: codedFailure("crawl_stopped", run.stopped) } : null },
    metadata: { scrapeId: task.scrapeId, url: task.url, sourceURL: task.url, videosRead: run.pages.length, videoSecondsWatched: run.videoSecondsWatched },
  };
}

export function crawlAnswer(attempt: string, result: CrawlResult, run: { scrapeId: string; url: string }) {
  return {
    // Firecrawl's robotsBlocked: an app has no robots.txt, and the rows the caller's paths leave out are not listed.
    crawl: { attempt, pages: result.pages, errors: result.errors, robotsBlocked: [],
      stopped: result.stopped && { ...result.stopped, error: codedFailure("crawl_stopped", result.stopped.error) },
      ...(result.stoppedAt ? { stoppedAt: result.stoppedAt } : {}), lists: result.lists,
      ...(result.resumes.length ? { resumes: result.resumes } : {}), ...(result.continues ? { continues: result.continues } : {}) },
    metadata: { scrapeId: run.scrapeId, url: run.url, sourceURL: run.url, screensRead: result.screensRead },
  };
}

/**
 * Scrape's taps on the way to the start page (scrape's `ScrapeTapGuard`, checked before each tap is sent). The address is the
 * caller's, so its steps are tapped whatever their words, except:
 * - a running search is never closed: the crawl did not open it;
 * - a switch, or a row that holds one, is never tapped.
 */
export function crawlTapGuard(): ScrapeTapGuard {
  return ({ kind, band }) => {
    if (kind === "dismiss") return "a read-only crawl does not close a search it did not open";
    if (band.some((e) => e.type === "switch" || (e.on !== undefined && e.on !== null))) {
      return "a read-only crawl never taps a switch or a row that holds one";
    }
    return null;
  };
}

/** Every read past the interruption step (interruption.ts): backed out of once, or with `haltOnInterruption` stopped at once. A
 *  read with no frame is not looked at. The count closed on a page starts again at each tap or Back sent through it; `closeBack`
 *  is the Back key that closes an interruption, `io.back` by default. */
export function interruptionScrapeIo(
  io: ScrapeIo,
  haltOnInterruption: boolean,
  closed: string[],
  look: (f: InterruptionFrame) => Promise<InterruptionSeen | null>,
  closeBack: ScrapeIo["back"] = io.back,
): ScrapeIo {
  const page = { closed: 0 };
  const navBack = io.back;
  const press = io.closeTap ?? io.tap;
  return {
    ...io,
    freshRead: io.freshRead ?? (() => io.read(true)),
    tap: async (x, y) => {
      const r = await io.tap(x, y);
      if (r.ok) page.closed = 0;
      return r;
    },
    ...(navBack ? { back: async () => {
      const r = await navBack();
      if (r.ok) page.closed = 0;
      return r;
    } } : {}),
    read: async (fresh) => pastInterruptions(await io.read(fresh), {
      haltOnInterruption,
      notes: closed,
      page,
      judge: { look: async (screen: ScrapeScreen) => (screen.shot ? look({ shot: screen.shot, size: screen.size }) : null) },
      read: () => io.read(true),
      tap: async (p) => {
        const r = await press(p.x, p.y);
        return r.ok ? null : r.text || "the phone refused the tap";
      },
      ...(closeBack ? { back: async () => { const r = await closeBack(); return r.ok ? null : r.text || "the phone refused the Back key"; } } : {}),
      sleep: async (ms) => { await delay(ms); return false; },
    }),
  };
}

export interface ScreenApp {
  /** Its bundle id or package ("" when the read names none or failed) and, on the iPhone, its tree's Application label; on
   *  Android, the activity in front (`package/activity`) when the phone printed one. */
  app(): Promise<{ id: string; label: string; activity?: string }>;
  /** The app in front as the phone names it when asked, never a remembered answer, with no read of the screen: "" when it names
   *  none. */
  front?(): Promise<string>;
  /** Android's Back key, never a tap; false when the phone refused it. */
  back(): Promise<boolean>;
}

const OTHER_APP_BACKS = 3;

const FRONT_UNNAMED = "the phone did not name the app in front, so the interruption's close control was not pressed";

const REOPEN_ASKS = 10;
const REOPEN_POLL_MS = 200;
const COLD_START_ASKS = 20;

/**
 * Checks every read of a crawl against the address's app. An Android open may resume the app's task on another package's screen;
 * Back keys (OTHER_APP_BACKS at most) are sent until a read names the app. Where the phone can name the app in front, every read
 * after the opened one is checked by asking it, and it is asked again right before each tap or swipe.
 */
export function gatedIo(io: ScrapeIo, gate: CrawlGate, look: ScreenApp): ScrapeIo {
  let opened = false;
  let stoppedFresh = false;
  let afterBack: { screen: ScrapeScreen; seen: Awaited<ReturnType<ScreenApp["app"]>> } | null = null;
  const otherApp = (id: string) => gate.platform === "android" && !!id.trim() && !!appProblem(gate.want, id, gate.platform);
  const named = async (): ReturnType<ScreenApp["app"]> => {
    const id = !opened && look.front && gate.platform !== "android" ? await look.front() : "";
    return id ? { id, label: "" } : look.app();
  };
  const sendable = async (strict = false) => {
    opened = false;
    afterBack = null;
    if (gate.stop) return gate.stop;
    const id = look.front ? await look.front() : "";
    if (id) return gate.check(id, "");
    return strict ? FRONT_UNNAMED : null;
  };
  const gatedRead = async (fresh: Parameters<ScrapeIo["read"]>[0], first: () => Promise<ScrapeScreen>) => {
    if (gate.stop) throw new Error(gate.stop);
    const kept = typeof fresh === "boolean" ? afterBack : null;
    afterBack = null;
    let screen = kept?.screen ?? await first();
    let seen = kept?.seen ?? await named();
    for (let backs = 0; opened && backs < OTHER_APP_BACKS && otherApp(seen.id) && (await look.back()); backs++) {
      screen = await io.read(true);
      seen = await look.app();
    }
    const stop = opened ? gate.opened(seen.id, seen.label) : gate.check(seen.id, seen.label);
    opened = false;
    if (stop) throw new Error(stop);
    return seen.activity ? { ...screen, activity: seen.activity } : screen;
  };
  const stopApp = io.stopApp;
  return {
    ...io,
    ...(stopApp ? { stopApp: async (appId: string) => {
      if (gate.stop) return { ok: false, text: gate.stop };
      opened = false;
      afterBack = null;
      const r = await stopApp(appId);
      stoppedFresh = r.ok && appId === gate.want;
      return r;
    } } : {}),
    openApp: async (appId) => {
      if (gate.stop) return { ok: false, text: gate.stop };
      afterBack = null;
      const wasFresh = stoppedFresh;
      stoppedFresh = false;
      const r = await io.openApp(appId);
      const coldAndroid = r.ok && wasFresh && appId === gate.want && gate.platform === "android";
      if (coldAndroid) {
        let ready = false;
        let last = "";
        for (let ask = 0; ask < COLD_START_ASKS; ask++) {
          if (ask) await delay(REOPEN_POLL_MS);
          const id = (await look.app()).id;
          if (id) last = id;
          if (id && !otherApp(id)) {
            ready = true;
            break;
          }
        }
        if (!ready) {
          opened = false;
          return { ok: false, text: `${appId} did not come to the front after a fresh launch${last ? ` (${last} stayed in front)` : ""}` };
        }
      }
      opened = r.ok && appId === gate.want && !coldAndroid;
      return r;
    },
    read: (fresh) => gatedRead(fresh, () => io.read(fresh)),
    freshRead: () => gatedRead(true, () => (io.freshRead ? io.freshRead() : io.read(true))),
    tap: async (x, y) => {
      const stop = await sendable();
      return stop ? { ok: false, text: stop } : io.tap(x, y);
    },
    move: async (dir, travel, from) => {
      const stop = await sendable();
      if (stop) throw new Error(stop);
      return io.move(dir, travel, from);
    },
    ...(gate.platform === "android" ? {
      closeTap: async (x: number, y: number) => {
        const stop = await sendable(true);
        return stop ? { ok: false, text: stop } : io.tap(x, y);
      },
      back: async () => {
        opened = false;
        afterBack = null;
        if (gate.stop) return { ok: false, text: gate.stop, reopened: false };
        if (!(await look.back())) return { ok: false, text: "the phone refused the Back key", reopened: false };
        const screen = await io.read(true);
        const seen = await look.app();
        if (!otherApp(seen.id)) {
          afterBack = { screen, seen };
          return { ok: true, text: "", reopened: false };
        }
        const r = await io.openApp(gate.want);
        for (let ask = 0; r.ok && ask < REOPEN_ASKS; ask++) {
          const id = (await look.app()).id;
          if (id && id !== seen.id) break;
          await delay(REOPEN_POLL_MS);
        }
        opened = r.ok;
        return r.ok ? { ...r, reopened: true } : { ok: false, text: `the Back key left the app, and opening it again failed: ${r.text}`, reopened: false };
      },
    } : {}),
  };
}

export const LOCAL_IOS_PAGE_CRAWL_UNSUPPORTED =
  "local page crawl currently supports Android phones and emulators, not iPhone or iOS Simulator. Use scrape for a single iPhone screen, video crawl for video feeds, or Lusor Cloud for iPhone page crawls. Nothing was tapped.";

/**
 * The run's failure message as the caller reads it. A walk this phone cannot run is said without the agent tool's wording
 * (the engine names crawl and its daemon schema); every other failure, and every failure on a phone driven over adb
 * (`overAdb`), whose software no Lusor update changes, is the engine's own words.
 */
export function crawlFailureText(message: string, overAdb = false): string {
  if (overAdb || !message.startsWith("crawl_unavailable:")) return message;
  if (/on an iPhone.*read mode tree/i.test(message)) {
    return `crawl_unavailable: ${LOCAL_IOS_PAGE_CRAWL_UNSUPPORTED}`;
  }
  return /newer Lusor app|swipe_catch_schema/.test(message)
    ? "crawl_unavailable: this phone's Lusor software is too old to crawl. Update Lusor, then try again. Nothing was tapped."
    : "crawl_unavailable: this phone cannot run a crawl right now. Nothing was tapped.";
}
