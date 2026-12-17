import { db, dbConfigured } from "../../db.js";
import type { JudgeImage, JudgeUsageSink } from "@lusor/local/judge";
import { findKey, iosEdgeBack, iosSheetDismiss } from "@lusor/local/ios-rows";
import type { JevImage, JevQuestion } from "@lusor/local/checker";
import { boxOnFrame } from "@lusor/local/frame-box";
import { meteredWait } from "@lusor/local/metered";
import { CHROME_PACKAGE, chromePageLoad } from "../../chrome-webview.js";
import { judgeSame } from "@lusor/local/interact-core";
import { InteractStoppedError } from "@lusor/local/interact-engine";
import { DEVICE_WAIT_MAX_MS } from "../device-tools.js";
import { createPictureChromePage, type Captured, type ScreenReader, type ScreenView } from "../../screen-reader.js";
import {
  iosTopTapPoint, isVideoFormat, jsonCalls, pageHeading, pageMarkdown, parseAddress, readDocument, readPage, resolveAppId,
  PAGE_STILL_MIN, PAGE_STILL_QUESTION, runScrapeTask, SCRAPE_MAX_SCREENS, SEARCH_RUNS_MIN,
  SEARCH_RUNS_QUESTION, tapTab, toListTop, type turnEnding, verifiedJson, type ScrapeDocument,
  type ScrapeFormat, type ScrapeIo, type ScrapeMoveStart, type ScrapeRead, type ScrapeScreen,
  type ScrapeSpec, type TurnDocument,
} from "../../scrape.js";
import { treeScreen } from "../../tree-screen.js";
import { VIDEO_UNSUPPORTED, videoReader, type VideoReader } from "../../video.js";
import type { NestedVideoIo, VideoIo } from "../../video-types.js";
import { CrawlGate, type CrawlSpec, type PageRead } from "@lusor/local/crawl";
import { rootLabel } from "@lusor/local/ios-rows";
import {
  crawlAnswer, crawlFailureText, crawlPageWriter, crawlTapGuard, gatedIo, interruptionScrapeIo,
  localCrawlPageSink, videoCrawlAnswer, writeVideoPages, type CrawlPageStore, type ScreenApp,
  type VideoCrawlMode,
} from "../../crawl-pages.js";
import { storeScrapePictures } from "../../scrape-pictures.js";
import { artifactStore, type ArtifactStore } from "../../artifact-store.js";
import { codedFailure, failureCodeOf } from "../../task-error.js";
import { mapShotImage } from "../../map-shot.js";
import type { RawScreen } from "@lusor/local/screen-identity";
import { walkMap } from "../../app-map.js";
import { readLaunchableApps } from "@lusor/local/launchable-apps";
import { readClipboard, writeClipboard } from "@lusor/local/clipboard";
import { CLIPBOARD_MAX_BYTES, type NotificationList } from "@lusor/local/shortcuts";
import { notificationRefusalText } from "../../notification-tool.js";
import { foregroundId } from "@lusor/local/device-driver";
import { systemNotifications, type SystemRead, notificationsMarkdown } from "./system-reads.js";
import { capEventData } from "./events.js";
import { scrapeRunners } from "./registry.js";
import {
  captureParallelIosFrame,
  type IosCapturedFrame,
  type IosReadTreeFrameContext,
  type IosReusedFrame,
} from "./ios.js";
import type { MobileSession } from "./session.js";

export function selectScrapeIosReusedFrame(deps: {
  readMode: string;
  fresh: boolean | "verified" | { after: number };
  frameCtx?: IosReadTreeFrameContext;
  readMutationSeq: number;
  mutationSeqBefore: number;
  currentMutationSeq: number;
  readCacheBefore: number;
}): IosReusedFrame | null {
  if (
    deps.readMode === "tree"
    || deps.fresh === "verified"
    || !deps.frameCtx
    || deps.readMutationSeq !== deps.mutationSeqBefore
    || deps.currentMutationSeq !== deps.mutationSeqBefore
  ) {
    return null;
  }
  return deps.frameCtx.takeReused(
    deps.readCacheBefore,
    typeof deps.fresh === "object" ? deps.fresh.after : undefined,
  );
}

export function acceptScrapeParallelIosFrame(deps: {
  parallel: IosCapturedFrame | null;
  aborted: boolean;
  screenshotsBlocked: boolean;
  currentReadCacheSeq: number;
  readCacheBefore: number;
  currentMutationSeq: number;
  readMutationSeq: number;
  mutationSeqBefore: number;
}): IosCapturedFrame | null {
  if (
    !deps.parallel
    || deps.parallel.frame.settled !== true
    || deps.aborted
    || deps.screenshotsBlocked
    || deps.currentReadCacheSeq !== deps.readCacheBefore
    || deps.currentMutationSeq !== deps.mutationSeqBefore
    || deps.readMutationSeq !== deps.mutationSeqBefore
  ) {
    return null;
  }
  return deps.parallel;
}

export function createScrape(mobile: MobileSession) {
  const {
    driver, config, egress, scrapeStreamStop, scrapeSpec, stopForStream, crawlSpec, videoCrawl,
    console, extractState, settleMechanical, systemScrape, readMode, byokVision, byokScreen,
    onJudgeUsage, enqueueEventWrite, EVENT_INSERT_TIMEOUT_MS, recordingStartedAt,
    recordingBudgetDeadlineMs, appMap, readPolicy, sessionCheckerProblem, jevAskEgress,
    screenshotsBlocked, egressDeep, egressText, knownApp, extract, screenshotExposureError,
    stopSignal, interactTurn,
  } = mobile;

  async function clipboardText(signal?: AbortSignal): Promise<string> {
    const clip = await readClipboard({ driver, platform: config.platform, signal });
    if (!clip.ok) throw new Error(`${clip.code === "failed" ? "clipboard_failed" : clip.code}: ${clip.reason}`);
    return egress.project(clip.text);
  }

  async function setClipboardText(text: unknown, signal?: AbortSignal): Promise<number> {
    if (typeof text !== "string" || text.includes("\0")) throw new Error("bad_request: the clipboard text must be a string with no NUL character");
    const bytes = Buffer.byteLength(text, "utf8");
    if (bytes > CLIPBOARD_MAX_BYTES) throw new Error(`too_long: the text is ${bytes} bytes of UTF-8; at most ${CLIPBOARD_MAX_BYTES} fit`);
    if (egress.hasSecret(text)) throw new Error("secret: that text holds a Vault secret, and a secret never goes on the clipboard; nothing was set");
    const set = await writeClipboard({ driver, platform: config.platform, text, signal });
    if (!set.ok) throw new Error(`${set.code === "failed" ? "clipboard_failed" : set.code}: ${set.reason}`);
    return bytes;
  }

  const NOTIFICATIONS_UNSUPPORTED = new Set(["notification_unavailable", "notification_access_off"]);
  async function listNotifications(filter: { app?: unknown; replyableOnly?: unknown }, signal?: AbortSignal): Promise<NotificationList> {
    if (config.platform !== "android") throw new Error("not_supported: notifications are listed on Android phones only");
    if (filter.app !== undefined && typeof filter.app !== "string") throw new Error("bad_request: app must be a Lusor app name or a package");
    if (filter.replyableOnly !== undefined && typeof filter.replyableOnly !== "boolean") throw new Error("bad_request: replyableOnly must be true or false");
    const pkg = filter.app === undefined ? undefined : resolveAppId(filter.app, "android");
    const replyableOnly = filter.replyableOnly === true;
    const r = await mobile.dispatchTypedVerb("notification", { op: "list", ...(pkg ? { package: pkg } : {}), ...(replyableOnly ? { replyable_only: true } : {}) },
      signal, { skipPostDelay: true, reply: true });
    if (!r.ok) {
      const code = String(r.error_message ?? "").trim();
      throw new Error(`${r.unsupported || NOTIFICATIONS_UNSUPPORTED.has(code) ? "not_supported" : "notifications_failed"}: ${notificationRefusalText(code)}`);
    }
    return systemNotifications(r.reply?.notification, { package: pkg, replyableOnly }, (text) => egress.project(text));
  }

  async function systemRead(url: string, system: SystemRead, signal?: AbortSignal): Promise<ScrapeRead> {
    const base = { app: "", screensRead: 0, reachedEnd: true, tabs: [], moves: [] };
    const wants = (format: "markdown" | "json") => system.formats.includes(format);
    if (system.kind === "clipboard") {
      const text = await clipboardText(signal);
      return { ...base, title: "Clipboard", ...(wants("markdown") ? { markdown: text } : {}), ...(wants("json") ? { json: { text } } : {}) };
    }
    if (config.platform !== "android") {
      throw new Error(`unsupported_address: ${url} lists notifications on Android phones only; this phone is an iPhone. Nothing was sent`);
    }
    const list = await listNotifications(system.app === undefined ? {} : { app: system.app }, signal);
    return { ...base, title: "Notifications", ...(wants("markdown") ? { markdown: notificationsMarkdown(list.notifications) } : {}),
      ...(wants("json") ? { json: { notifications: list.notifications, ...(list.truncated ? { truncated: true } : {}) } } : {}) };
  }

  async function runScrape(callerSignal?: AbortSignal): Promise<void> {
    const signal = callerSignal ? AbortSignal.any([callerSignal, scrapeStreamStop.signal]) : scrapeStreamStop.signal;
    const spec = scrapeSpec;
    const startedAt = Date.now();
    const spent = { open_ms: 0, stop_ms: 0, read_ms: 0, app_ms: 0, tap_ms: 0, scroll_ms: 0, names_ms: 0, json_ms: 0, shot_ms: 0, clip_ms: 0, video_read_ms: 0 };
    const phase = async <T>(key: keyof typeof spent, work: () => Promise<T>): Promise<T> => {
      const at = Date.now();
      try {
        return await work();
      } finally {
        spent[key] += Date.now() - at;
      }
    };
    const streamEnded = async () => {
      if (callerSignal?.aborted) return undefined;
      if (!mobile.streamStop && (await mobile.streamStillDown())) stopForStream();
      return mobile.streamStop;
    };
    const failed = crawlSpec || videoCrawl !== null ? "crawl_failed" : "scrape_failed";
    const fail = async (message: string, code = failed): Promise<void> => {
      console.error(`[scrape] ${JSON.stringify({ session_id: config.session_id, ok: false, error: egress.project(String(message)).slice(0, 300) })}`);
      extractState.outputMode = "unofficial";
      const stream = await streamEnded();
      await settleMechanical("failed", stream ? codedFailure(stream.code, stream.message) : codedFailure(code, message), undefined, stream?.code);
    };
    if (!spec) return fail("this run's scrape address could not be read");
    if (systemScrape) {
      if ("error" in systemScrape) return fail(systemScrape.error);
      try {
        const read = await systemRead(spec.url, systemScrape, signal);
        extractState.outputMode = "official";
        extractState.answer = documentOf(read, startedAt, { url: spec.url, sourceURL: spec.url });
        console.info(`[scrape] ${JSON.stringify({ session_id: config.session_id, ok: true, system: systemScrape.kind, ms: Date.now() - startedAt })}`);
        await settleMechanical("completed", `read ${spec.url}`);
      } catch (error) {
        await fail(error instanceof Error ? error.message : String(error), failureCodeOf(error, failed));
      }
      return;
    }
    const reader = mobile.pictureReader;
    const treeOnly = readMode === "tree";
    if (!reader && !treeOnly) {
      if (!byokVision || crawlSpec) return fail(mobile.NO_SCREEN_READER);
      if (spec.formats.some(isVideoFormat)) return fail(VIDEO_UNSUPPORTED);
      if (byokScreen) {
        try {
          const read = await byokScreenScrape(spec, signal);
          const document = await phase("shot_ms", () => storeScrapePictures(config.session_id,
            documentOf(read, startedAt, { url: spec.url, sourceURL: spec.url }), artifactStore()));
          extractState.outputMode = "official";
          extractState.answer = document;
          await settleMechanical("completed", `read ${spec.url}`);
        } catch (error) {
          await fail(error instanceof Error ? error.message : String(error), failureCodeOf(error, failed));
        }
        return;
      }
    }
    if (treeOnly) {
      const pictured = spec.formats.find((f) => isVideoFormat(f) || f === "screenshot" || (typeof f === "object" && f.type === "screenshot"));
      if (pictured) {
        return fail(`unsupported_option: the ${typeof pictured === "string" ? pictured : pictured.type} format needs the screen's picture, ` +
          `which read mode tree never reads; nothing was sent`);
      }
      if (crawlSpec && !("error" in crawlSpec) && crawlSpec.resume?.mode === "continue") {
        return fail("continue_unproven: continue proves its place by comparing the stop's frame with the screen's picture, which read mode tree " +
          "never reads; resume with startOver or goto. Nothing was sent");
      }
    }

    const target = (() => { try { return resolveAppId(parseAddress(spec.url, spec.app).app, config.platform); } catch { return ""; } })();
    const closed: string[] = [];
    const io = scrapeIo(reader, phase, signal, onJudgeUsage, { tree: { app: target }, prefetchInterruption: true });
    const look = screenApp(phase, signal);
    if (crawlSpec) {
      if ("error" in crawlSpec) return fail(crawlSpec.error);
      const attempt = crypto.randomUUID();
      try {
        const run = await crawlRun(crawlSpec, io, look, attempt, signal);
        const pages = `${run.pages.length} page${run.pages.length === 1 ? "" : "s"}`;
        if (signal.aborted || (await streamEnded())) return fail(`the crawl was stopped after ${pages}`, "stopped");
        extractState.outputMode = "official";
        extractState.answer = crawlAnswer(attempt, run, { scrapeId: config.session_id, url: crawlSpec.url });
        for (const mark of run.resumes) {
          const row = { session_id: config.session_id, type: "crawl_resume", timestamp: mark.when, data: { attempt, ...mark }, screenshot_id: null, step_index: null };
          if (dbConfigured()) void enqueueEventWrite(() => db().insertEvent(row, EVENT_INSERT_TIMEOUT_MS)).catch(() => {});
        }
        console.info(`[crawl] ${JSON.stringify({ session_id: config.session_id, ok: true, ms: Date.now() - startedAt, pages: run.pages.length,
          screens: run.screensRead, errors: run.errors.length, ...spent })}`);
        await settleMechanical("completed", `crawled ${crawlSpec.url}: ${pages}`);
      } catch (error) {
        const overAdb = (await mobile.deviceProfile(signal).catch(() => null))?.slowDragMs !== undefined;
        await fail(crawlFailureText(error instanceof Error ? error.message : String(error), overAdb), failureCodeOf(error, failed));
      }
      return;
    }
    try {
      const appId = resolveAppId(parseAddress(spec.url, spec.app).app, io.platform);
      let read: ScrapeRead;
      if (spec.formats.some(isVideoFormat)) {
        if (!reader) return await fail(mobile.NO_SCREEN_READER);
        const video = videoReader();
        if (!video) return await fail(VIDEO_UNSUPPORTED);
        const problem = video.configProblem();
        if (problem) return await fail(`the video reader is not configured (${problem})`);
        if (videoCrawl && "error" in videoCrawl) return await fail(videoCrawl.error);
        if (videoCrawl?.mode === "nested") return await runNestedVideoCrawl(spec, videoCrawl, appId, video, phase, signal);
        read = await video.runVideoScrape(videoCrawl === null ? spec : { ...spec, maxVideos: videoCrawl.limit }, videoIo(video, reader, phase, appId),
          { origin: recordingStartedAt, deadline: recordingBudgetDeadlineMs, logFields: { session_id: config.session_id }, ...(signal ? { signal } : {}) });
        if (videoCrawl !== null) return await settleVideoCrawl(spec.url, read, phase);
      } else {
        read = await runScrapeTask(spec, { ...addressIo(reader, phase, signal, onJudgeUsage, appId, closed),
          reached: walkMap(appMap, appId, io.platform, (t) => egress.project(t)).reached }, signal);
      }
      const built: ScrapeDocument = documentOf(read, startedAt, { url: read.url ?? spec.url, sourceURL: spec.url });
      const store = artifactStore();
      const document = await phase("shot_ms", async () =>
        storeVideoFrames(await storeScrapePictures(config.session_id, built, store), store));
      extractState.outputMode = "official";
      extractState.answer = document;
      const box = reader?.size();
      console.info(`[scrape] ${JSON.stringify({ session_id: config.session_id, ok: true, ms: document.metadata.durationMs,
        formats: spec.formats.map((f) => (typeof f === "string" ? f : f.type)), screens: read.screensRead, ...spent,
        size: box ? `${box.width}x${box.height}` : null,
        moves: read.moves.map((m) => `${m.dir === "up" ? "-" : ""}${m.travel ?? "step"}>${m.measured ?? "none"}`),
        ...(closed.length ? { closed } : {}),
        ...(read.warning ? { warning: egress.project(read.warning).slice(0, 300) } : {}) })}`);
      await settleMechanical("completed", `read ${spec.url}`);
    } catch (error) {
      await fail(error instanceof Error ? error.message : String(error), failureCodeOf(error, failed));
    }
  }
  async function settleVideoCrawl(url: string, read: ScrapeRead, phase: <T>(key: "shot_ms", work: () => Promise<T>) => Promise<T>): Promise<void> {
    const attempt = crypto.randomUUID();
    const write = crawlPageWriter(attempt, crawlPageStore());
    const store = artifactStore();
    const run = await writeVideoPages(read, url, {
      store: (page, firstPicture) => phase("shot_ms", () => storeVideoFrames(page, store, firstPicture)),
      write,
      now: () => new Date().toISOString(),
    });
    if (run.pages.length === 0) throw new Error("not_stored: no watched video's document could be stored");
    extractState.outputMode = "official";
    extractState.answer = videoCrawlAnswer(attempt, { ...run, ...(read.stopped ? { stopped: read.stopped } : {}) }, { scrapeId: config.session_id, url });
    console.info(`[crawl] ${JSON.stringify({ session_id: config.session_id, ok: true, video: true, pages: run.pages.length,
      seconds: run.videoSecondsWatched, errors: run.errors.length })}`);
    await settleMechanical("completed", `crawled ${url}: ${run.pages.length} video${run.pages.length === 1 ? "" : "s"}`);
  }

  async function runNestedVideoCrawl(spec: ScrapeSpec, crawl: VideoCrawlMode, appId: string, video: VideoReader,
    phase: <T>(key: "open_ms" | "stop_ms" | "read_ms" | "app_ms" | "tap_ms" | "scroll_ms" | "names_ms" | "json_ms" | "shot_ms" | "clip_ms" | "video_read_ms",
      work: () => Promise<T>) => Promise<T>, signal: AbortSignal): Promise<void> {
    if (!video.runNestedVideoCrawl) throw new Error(`unsupported_option: video crawls of lists and grids run only on Lusor cloud; ${VIDEO_UNSUPPORTED}`);
    const reader = mobile.newScreenReader(null);
    if (!reader) throw new Error(mobile.NO_SCREEN_READER);
    const attempt = crypto.randomUUID();
    try {
      const run = await video.runNestedVideoCrawl({ url: spec.url, formats: spec.formats, appId, crawl,
        ...(spec.maxSecondsPerVideo !== undefined ? { maxSecondsPerVideo: spec.maxSecondsPerVideo } : {}),
        ...(spec.captureCaptions !== undefined ? { captureCaptions: spec.captureCaptions } : {}), ...(spec.freshLaunch ? { freshLaunch: true } : {}) },
      nestedVideoIo(video, reader, phase, appId, spec, crawl, attempt, signal),
      { origin: recordingStartedAt, deadline: recordingBudgetDeadlineMs, logFields: { session_id: config.session_id }, signal });
      if (run.pages.length === 0) throw new Error(run.stopped ?? run.errors.at(-1)?.error ?? "no video item was found to watch on the list or grid");
      extractState.outputMode = "official";
      extractState.answer = videoCrawlAnswer(attempt, run, { scrapeId: config.session_id, url: spec.url });
      console.info(`[crawl] ${JSON.stringify({ session_id: config.session_id, ok: true, video: "nested", pages: run.pages.length,
        seconds: run.videoSecondsWatched, errors: run.errors.length, ...(run.stopped ? { stopped: egress.project(run.stopped).slice(0, 300) } : {}) })}`);
      await settleMechanical("completed", `crawled ${spec.url}: ${run.pages.length} video${run.pages.length === 1 ? "" : "s"}`);
    } finally {
      reader.cancel();
    }
  }

  function nestedVideoIo(video: VideoReader, reader: ScreenReader,
    phase: <T>(key: "open_ms" | "stop_ms" | "read_ms" | "app_ms" | "tap_ms" | "scroll_ms" | "names_ms" | "json_ms" | "shot_ms" | "clip_ms" | "video_read_ms",
      work: () => Promise<T>) => Promise<T>,
    appId: string, spec: ScrapeSpec, crawl: VideoCrawlMode, attempt: string, signal: AbortSignal): NestedVideoIo {
    const front = () => phase("app_ms", async () => foregroundId(await readPolicy.ask(signal).catch((e: unknown) => { if (signal.aborted) throw e; return null; })));
    const look = screenApp(phase, signal);
    const owner: ScreenApp = { ...look, app: async () => ({ id: (await front()) || appId, label: "" }), front };
    const backKey = config.platform === "android" ? async () => ({ ok: await look.back(), text: "", reopened: false }) : undefined;
    const raw = scrapeIo(reader, phase, signal, null, { tree: { app: appId }, prefetchInterruption: true });
    const closed: string[] = [];
    const io = interruptionScrapeIo(gatedIo(raw, new CrawlGate(appId, config.platform), owner), crawl.haltOnInterruption, closed,
      mobile.interruptionLookFor(signal, null), backKey);
    const ask = raw.ask;
    const store = artifactStore();
    const write = crawlPageWriter(attempt, crawlPageStore());
    const size = () => mobile.iosPointSize?.() ?? reader.size() ?? { width: 430, height: 932 };
    const swipe = async (params: Record<string, unknown>, sig: AbortSignal) =>
      phase("tap_ms", async () => {
        try {
          return (await mobile.interactEngine.swipe({ ...params, raw: true, capture: false, signal: sig })).ok;
        } catch (e) {
          if (e instanceof InteractStoppedError) return false;
          throw e;
        }
      });
    const box = async (screen: ScrapeScreen, purpose: string, q: { row: string; vis: string }) =>
      ask && screen.shot ? boxOnFrame(ask, purpose, screen.shot, screen.size.width, screen.size.height, q) : null;
    return {
      platform: config.platform,
      video: videoIo(video, reader, phase, appId, null),
      openParent: async (sig) => {
        const first = await runScrapeTask({ url: spec.url, formats: ["markdown"], maxScreens: 1, ...(spec.freshLaunch ? { freshLaunch: true } : {}) },
          io, sig, crawlTapGuard());
        const address = parseAddress(spec.url);
        const tabs = !("web" in address) && address.path.length === 0 ? first.tabs.map((t) => t.name) : [];
        return { screen: await io.read(true), tabs };
      },
      read: () => io.read(true),
      front,
      tap: (x, y) => io.tap(x, y),
      back: async () => (await io.back?.())?.ok ?? false,
      edgeBack: (sig) => swipe(iosEdgeBack(size()), sig),
      sheetDismiss: (sig) => swipe(iosSheetDismiss(size()), sig),
      boxBack: async (screen) => {
        const found = await box(screen, "crawl: video back", { row: "Select the Back, Close or Minimize button in the top bar of `screen`.",
          vis: "Is a Back, Close or Minimize button shown in the top bar of `screen`?" });
        return found?.verdict === "found" && found.y <= screen.size.height / 4 ? { x: found.x, y: found.y } : null;
      },
      boxItem: async (screen) => {
        const found = await box(screen, "crawl: video item", { row: "Select the thumbnail of the topmost video in the list or grid of `screen`.",
          vis: "Does `screen` show a list or grid of videos with a thumbnail?" });
        return found?.verdict === "found" ? { x: found.x, y: found.y, w: found.w, h: found.h } : null;
      },
      sameScreen: async (before, after, list, sig) => (sessionCheckerProblem() ? NaN
        : judgeSame((purpose, images, qs) => jevAskEgress(purpose, images, qs, { signal: sig, onUsage: null, logFields: { session_id: config.session_id },
          mayDispatch: () => !screenshotsBlocked() }), list ? "crawl: video list back" : "crawl: video opened", before, after, list)),
      scrollDown: async () => io.move("down").then((r) => r.moved, () => false),
      tapTab: (name, sig) => tapTab(name, io, sig, crawlTapGuard()),
      thumb: (shot, band) => video.pictureThumb(Buffer.from(shot.data, "base64"), band).catch(() => null),
      store: (page, firstPicture) => phase("shot_ms", () => storeVideoFrames(page, store, firstPicture)),
      write,
      now: () => new Date().toISOString(),
    };
  }

  function crawlPageStore(): CrawlPageStore {
    return {
      redact: (data) => {
        const safe = egressDeep<Record<string, unknown>>({ ...data }, { egress_error: true });
        return "attempt" in safe ? safe : null;
      },
      cap: capEventData,
      insert: (data) => {
        const local = dbConfigured() ? undefined : localCrawlPageSink(config.session_id);
        if (local) {
          local(data);
          return Promise.resolve();
        }
        if (!dbConfigured() || !config.session_id) return Promise.reject(new Error("no database is configured"));
        mobile.lastEventEmittedMs = Date.now();
        const row = { session_id: config.session_id, type: "crawl_page", timestamp: new Date().toISOString(), data, screenshot_id: null, step_index: null };
        return enqueueEventWrite(() => db().insertEvent(row, EVENT_INSERT_TIMEOUT_MS));
      },
    };
  }

  if (scrapeSpec && config.session_id) scrapeRunners.set(config.session_id, runScrape);

  function screenApp(phase: <T>(key: "app_ms" | "tap_ms", work: () => Promise<T>) => Promise<T>, signal: AbortSignal | undefined): ScreenApp {
    return {
      app: () => phase("app_ms", async () => {
        if (config.platform === "ios") {
          if (!mobile.iosMap || "error" in (await mobile.iosMap.read(signal))) return { id: "", label: "" };
          const snap = mobile.iosMap.pairSnapshot() ?? (await mobile.iosMap.snapshot(signal));
          return { id: snap?.application ?? "", label: snap ? rootLabel(snap.tree) ?? "" : "" };
        }
        const front = await readPolicy.ask(signal);
        const activity = front && "bundleId" in front ? front.activity : undefined;
        return { id: foregroundId(front), label: "", ...(activity ? { activity } : {}) };
      }),
      ...(config.platform === "android" ? {
        front: () => phase("app_ms", async () => foregroundId(await readPolicy.ask(signal).catch((e: unknown) => { if (signal?.aborted) throw e; return null; }))),
      } : {}),
      back: () => phase("tap_ms", async () => {
        try {
          return (await mobile.interactEngine.back({ raw: true, capture: false, signal })).ok;
        } catch (e) {
          if (e instanceof InteractStoppedError) return false;
          throw e;
        }
      }),
    };
  }

  function addressGate(io: ScrapeIo, appId: string, look: ScreenApp): ScrapeIo {
    return config.platform === "android" ? gatedIo(io, new CrawlGate(appId, "android", "scrape"), look) : io;
  }

  function addressIo(
    reader: ScreenReader | null,
    phase: <T>(key: "open_ms" | "stop_ms" | "read_ms" | "app_ms" | "tap_ms" | "scroll_ms" | "names_ms" | "json_ms" | "shot_ms", work: () => Promise<T>) => Promise<T>,
    signal: AbortSignal | undefined,
    onUsage: JudgeUsageSink | null,
    appId: string,
    closed: string[] = [],
    opts: { noSettle?: true } = {},
  ): ScrapeIo {
    return judgedIo(reader, phase, signal, onUsage, appId, closed, config.halt_on_interruption, true, opts);
  }

  function judgedIo(
    reader: ScreenReader | null,
    phase: <T>(key: "open_ms" | "stop_ms" | "read_ms" | "app_ms" | "tap_ms" | "scroll_ms" | "names_ms" | "json_ms" | "shot_ms", work: () => Promise<T>) => Promise<T>,
    signal: AbortSignal | undefined,
    onUsage: JudgeUsageSink | null,
    appId: string,
    closed: string[],
    haltOnInterruption: boolean,
    gate = false,
    opts: { noSettle?: true } = {},
  ): ScrapeIo {
    const look = screenApp(phase, signal);
    const raw = scrapeIo(reader, phase, signal, onUsage, {
      tree: { app: appId },
      prefetchInterruption: true,
      ...(opts.noSettle ? { noSettle: true } : {}),
    });
    const io = gate ? addressGate(raw, appId, look) : raw;
    const backKey = config.platform === "android" ? async () => ({ ok: await look.back(), text: "", reopened: false }) : undefined;
    return sessionCheckerProblem() ? io
      : interruptionScrapeIo(io, haltOnInterruption, closed, mobile.interruptionLookFor(signal), backKey);
  }

  const OPEN_URL_FRONT_MS = 10_000;
  const OPEN_URL_POLL_MS = 500;

  function scrapeIo(
    reader: ScreenReader | null,
    phase: <T>(key: "open_ms" | "stop_ms" | "read_ms" | "tap_ms" | "scroll_ms" | "names_ms" | "json_ms" | "shot_ms", work: () => Promise<T>) => Promise<T>,
    signal: AbortSignal | undefined,
    onUsage: JudgeUsageSink | null,
    readOpts: { ocrOnly?: true; tree?: { app: string }; prefetchInterruption?: true; noSettle?: true } = {},
  ): ScrapeIo {
    const asScrapeScreen = (view: ScreenView): ScrapeScreen => ({
      app: view.app,
      title: view.title,
      size: view.size,
      reads: view.reads,
      shot: view.shot,
      statusBarEnd: view.statusBarEnd,
      ...(view.still ? { still: true as const } : {}),
      els: view.els.map((e) => ({ label: e.label, desc: e.desc, ident: e.ident, value: e.value ?? "", type: e.type, frame: e.frame, on: e.on, src: e.src,
        ...(e.lines ? { lines: e.lines } : {}) })),
    });
    const searchSeen = new Map<string, boolean>();
    let treeRead: { screen: ScrapeScreen; frame: Captured | null; tree: string } | null = null;
    const treeShots = new WeakSet<JevImage>();
    const readsTree = async () => !!readOpts.tree && readPolicy.modeFor(readOpts.tree.app || undefined) !== "screen" &&
      (await readPolicy.treeMode(signal)) !== "screen";
    const readTree = async (fresh: boolean | "verified" | { after: number }): Promise<ScrapeScreen> => {
      const calledAt = Date.now();
      const sig = signal ?? AbortSignal.timeout(30_000);
      const blocked = () => new Error("screenshots are briefly unavailable while a secure entry is being requested");
      if (screenshotsBlocked()) throw blocked();
      const iosHold = config.platform === "ios" && readMode !== "tree" ? mobile.iosReadHold : null;
      const runRead = async (frameCtx?: IosReadTreeFrameContext): Promise<ScrapeScreen> => {
        const canParallel = config.platform === "ios"
          && readMode !== "tree"
          && fresh !== "verified"
          && !readOpts.noSettle
          && !screenshotsBlocked()
          && Boolean(mobile.iosMap && !mobile.iosMap.hasReusableHold?.());
        const mutationSeqBefore = mobile.deviceMutationSeq;
        const readCacheBefore = mobile.readCacheSeq?.() ?? mobile.deviceMutationSeq;
        const parallelController = canParallel ? new AbortController() : null;
        const parallelSignal = parallelController ? AbortSignal.any([sig, parallelController.signal]) : undefined;
        const parallelWork: Promise<IosCapturedFrame | null> | null = parallelSignal
          ? captureParallelIosFrame({
              signal: parallelSignal,
              seq: readCacheBefore,
              deviceMutationSeq: () => mobile.readCacheSeq?.() ?? mobile.deviceMutationSeq,
              screenshotsBlocked,
              captureForScreen: mobile.captureForScreen,
              ...(typeof fresh === "object" ? { afterMs: fresh.after } : {}),
              prefetchInterruption: readOpts.prefetchInterruption && !sessionCheckerProblem()
                ? (shot, prefetchSig) => {
                    const bounds = mobile.iosMap?.size();
                    if (!bounds || bounds.width <= 0 || bounds.height <= 0) return Promise.resolve(null);
                    return mobile.interruptionLookFor(prefetchSig, onUsage)({ shot, size: bounds, prefetch: true });
                  }
                : undefined,
            })
          : null;
        let readResult;
        try {
          readResult = await mobile.interactEngine.read({ fresh: fresh === false ? true : fresh, raw: true, discloseRefs: false, signal: sig });
        } catch (e) {
          parallelController?.abort();
          void parallelWork?.catch(() => null);
          if (e instanceof InteractStoppedError) throw e;
          throw new Error(`the screen could not be read: ${egressText(e instanceof Error ? e.message : String(e)) ?? "the tree read failed"}`);
        }
        const readScreen = readResult.screen;
        const tree = readScreen.pairSnapshot?.tree ?? readScreen.tree ?? readScreen.text;
        const size = readScreen.size.width > 0 && readScreen.size.height > 0 ? readScreen.size : undefined;
        const app = readScreen.pairSnapshot?.application ?? readScreen.app ?? "";
        const scrollsOn = readScreen.cannotScrollDown === true ? false : undefined;
        if (!size) {
          parallelController?.abort();
          void parallelWork?.catch(() => null);
          throw new Error("the screen's size is unknown, so its tree cannot be placed");
        }
        if (screenshotsBlocked()) {
          parallelController?.abort();
          void parallelWork?.catch(() => null);
          frameCtx?.seedAtRead(null);
          throw blocked();
        }
        const reused = selectScrapeIosReusedFrame({
          readMode,
          fresh,
          frameCtx,
          readMutationSeq: readResult.mutationSeq,
          mutationSeqBefore,
          currentMutationSeq: mobile.deviceMutationSeq,
          readCacheBefore,
        });
        let frame: Captured | null;
        let shot: JevImage | null;
        if (reused) {
          parallelController?.abort();
          void parallelWork?.catch(() => null);
          frame = reused.frame;
          shot = reused.shot;
        } else {
          const parallel = acceptScrapeParallelIosFrame({
            parallel: parallelWork ? await parallelWork : null,
            aborted: sig.aborted,
            screenshotsBlocked: screenshotsBlocked(),
            currentReadCacheSeq: mobile.readCacheSeq?.() ?? mobile.deviceMutationSeq,
            readCacheBefore,
            currentMutationSeq: mobile.deviceMutationSeq,
            readMutationSeq: readResult.mutationSeq,
            mutationSeqBefore,
          });
          if (parallel) {
            frame = parallel.frame;
            shot = parallel.shot;
            frameCtx?.seedAtRead(shot);
          } else {
            parallelController?.abort();
            frame = readMode === "tree"
              ? null
              : await mobile.captureForScreen(
                  sig,
                  fresh === "verified"
                    ? { settle: "required", newerThanMs: calledAt }
                    : { settle: readOpts.noSettle ? "transition" : true },
                );
            if (screenshotsBlocked()) {
              frameCtx?.seedAtRead(null);
              throw blocked();
            }
            if (!frame && readPolicy.base !== "tree") {
              frameCtx?.seedAtRead(null);
              throw new Error(mobile.streamStop?.message ?? "the video stream did not supply a fresh frame");
            }
            shot = frame ? await mapShotImage(Buffer.from(frame.data, "base64")) : null;
            if (screenshotsBlocked()) {
              frameCtx?.seedAtRead(null);
              throw blocked();
            }
            frameCtx?.seedAtRead(shot);
          }
        }
        if (shot) {
          treeShots.add(shot);
          if (frame?.takenAtMs !== undefined) mobile.frameTakenAt.set(shot, frame.takenAtMs);
        }
        const read = treeScreen(tree, { app: app || knownApp(), size, ...(shot ? { shot } : {}), ...(frame?.settled ? { still: true as const } : {}) });
        const screen = scrollsOn === false ? { ...read, cannotScrollDown: true as const } : read;
        treeRead = { screen, frame, tree };
        return screen;
      };
      return iosHold ? iosHold.withReadTreeFrame(runRead) : runRead();
    };
    const screenRead = async (fresh: boolean | "verified" | { after: number }, opts: { noBanner?: true } = {}): Promise<ScrapeScreen> => {
      if (await readsTree()) return phase("read_ms", () => readTree(fresh));
      treeRead = null;
      if (!reader) throw new Error(mobile.NO_SCREEN_READER);
      return asScrapeScreen(await phase("read_ms", () => reader.read(signal ?? AbortSignal.timeout(30_000), fresh,
        {
          ...(crawlSpec ? { crawl: true } : {}),
          ...(readOpts.ocrOnly ? { ocrOnly: true } : {}),
          ...(readOpts.noSettle ? {} : { settle: true }),
          ...opts,
        })));
    };
    return {
      platform: config.platform,
      openApp: (appId: string) => phase("open_ms", async () => {
        const r = await mobile.interactEngine.open({ app: appId, raw: true, capture: false, signal });
        return r.ok ? { ok: true, text: "" } : { ok: false, text: egressText(r.error ?? "") ?? "the phone refused it" };
      }),
      ...(config.platform === "ios" || config.device_shell ? {
        stopApp: (appId: string) => phase("stop_ms", async () => {
          const r = await mobile.interactEngine.stop({ app: appId, raw: true, capture: false, signal });
          return r.ok ? { ok: true, text: "" } : { ok: false, text: egressText(r.error ?? "") ?? "the phone refused it" };
        }),
      } : {}),
      // Only Chrome's address bar is known by its id, so only Chrome's load is waited for. Another app is
      // open once its package comes to the front after the intent; one already in front is sent Home first, since its old
      // screen would otherwise pass for the link's page.
      ...(config.platform === "android" ? {
        openUrl: (url: string, appId: string) => phase("open_ms", async (): Promise<{ ok: true; url?: string } | { ok: false; text: string; missing?: true }> => {
          const refused = (text: string) => ({ ok: false as const, text: egressText(text) ?? "the phone refused it" });
          if (appId !== CHROME_PACKAGE) {
            const until = Date.now() + OPEN_URL_FRONT_MS;
            let front = "";
            const readFront = async () => {
              front = foregroundId(await readPolicy.ask(signal).catch((e: unknown) => { if (signal?.aborted) throw e; return null; }));
              return front;
            };
            const frontUntil = async (done: (id: string) => boolean) => {
              for (;;) {
                if (done(await readFront())) return true;
                if (Date.now() >= until) return false;
                if (await mobile.sleepWithAbort(OPEN_URL_POLL_MS, signal)) throw new Error("the scrape was stopped");
              }
            };
            const away = (id: string) => id !== "" && id !== appId;
            if (!away(await readFront())) {
              const home = await mobile.interactEngine.home({ raw: true, capture: false, signal });
              if (!home.ok) return refused(home.error ?? "the phone refused it");
              if (!(await frontUntil(away))) {
                return { ok: false, text: (front ? `${appId} was in front before the link and stayed there after Home` : "the app in front could not be read") +
                  ", so an earlier screen could not be told from this link's page; nothing was read" };
              }
            }
            const sent = await mobile.viewIntent(url, appId, signal);
            if (!sent.ok) return refused(sent.text);
            if (await frontUntil((id) => id === appId)) return { ok: true };
            const apps = await readLaunchableApps({ driver: { channelShell: mobile.channelShellThroughGuard }, userId: config.target_user_id, signal });
            if (apps.ok && !apps.apps.some((a) => a.package === appId)) return { ok: false, text: "", missing: true };
            return { ok: false, text: `${appId} did not come to the front within ${OPEN_URL_FRONT_MS / 1000} s (${front || "no app"} stayed there), ` +
              "so it may not open this link; nothing was read" };
          }
          const chrome = createPictureChromePage();
          if (!reader || !chrome) return refused(mobile.NO_SCREEN_READER);
          const ms = DEVICE_WAIT_MAX_MS;
          const load = await chromePageLoad(url, ms, {
            read: async () => {
              const v = await reader.read(signal ?? AbortSignal.timeout(30_000), true, { settle: true });
              return chrome.map(v.els, v.size.height);
            },
            errorCode: chrome.errorCode,
            send: (address) => mobile.viewIntent(address, appId, signal),
            now: () => Date.now(),
            sleep: async (wait) => { if (await mobile.sleepWithAbort(wait, signal)) throw new Error("the scrape was stopped"); },
          });
          if (load.refused !== undefined) return refused(load.refused);
          if (load.failed) return refused(load.failed);
          if (load.loaded) return { ok: true, url: load.shown };
          return { ok: false, text: `${new URL(url).host} did not show this request's page within ${ms / 1000} s; the address bar shows "${egressText(load.bar) ?? ""}"` };
        }),
      } : {}),
      read: (fresh: boolean | "verified" | { after: number }) => screenRead(fresh),
      freshRead: () => screenRead(true, { noBanner: true }),
      frameAfter: (screen: ScrapeScreen) => (screen.shot ? mobile.frameAfter(screen.shot, signal) : Promise.resolve(null)),
      ...(sessionCheckerProblem() ? {} : {
        ask: (purpose: string, images: Record<string, JevImage>, qs: Record<string, JevQuestion>) => jevAskEgress(purpose, images, qs,
          { ...(signal ? { signal } : {}), onUsage, logFields: { session_id: config.session_id }, mayDispatch: () => !screenshotsBlocked() }),
      }),
      tap: (x: number, y: number) => phase("tap_ms", async () => {
        const r = await mobile.interactEngine.tap({ x, y, raw: true, capture: false, sendGateSkip: "mechanical", signal });
        return { ok: r.ok, text: r.ok ? "" : egressText(r.error ?? "") ?? "the phone refused it" };
      }),
      ...(config.platform === "ios" ? {
        topTap: (screen: ScrapeScreen) => {
          const full = treeRead?.screen === screen ? treeRead.tree : mobile.iosMap?.pairSnapshot()?.tree ?? mobile.iosMap?.tree() ?? "";
          return iosTopTapPoint(screen, full);
        },
      } : {}),
      sleep: (ms: number) => mobile.sleepWithAbort(ms, signal),
      move: (dir: "up" | "down", travel?: number, from?: ScrapeMoveStart) => phase("scroll_ms", async () => {
        const box = treeRead?.screen.size ?? reader?.size();
        if (!box || !(box.width > 0 && box.height > 0)) throw new Error("the screen's size is unknown, so its list cannot be moved");
        const r = await mobile.interactEngine.scroll({
          direction: dir,
          by: "scrape",
          ...(travel !== undefined ? { travel } : {}),
          ...(from ? { from } : {}),
          size: box,
          tree: "",
          raw: true,
          capture: false,
          reply: true,
          sendGateSkip: "mechanical",
          signal,
        });
        if (!r.ok) throw new Error(`the list was not moved: ${egressText(r.error ?? "") ?? "the phone refused the swipe"}`);
        if (r.scroll?.caught && typeof (findKey(r.reply, "catch_check_ms") ?? findKey(r.details?.capture, "catch_check_ms")) !== "number") {
          throw new Error("the list's move is unproven: the iPhone ran the caught flick without saying its catch ran (no catch_check_ms in its reply)");
        }
        return { moved: true, text: "", startY: r.startY ?? Number(r.scroll?.params.startY), ...(r.slowDrag ? { slowDrag: true as const } : {}) };
      }),
      names: () => phase("names_ms", async (): Promise<ScrapeScreen | null> => {
        if (treeRead || !reader) return null;
        const named = (await reader.names(signal ?? new AbortController().signal)) ?? reader.current();
        return named ? asScrapeScreen(named) : null;
      }),
      searchRuns: async (screen: ScrapeScreen): Promise<boolean> => {
        if (!screen.shot || sessionCheckerProblem()) return false;
        const seen = searchSeen.get(screen.shot.data);
        if (seen !== undefined) return seen;
        const a = await jevAskEgress("scrape: search screen", [screen.shot], { search: { type: "noul", instructions: SEARCH_RUNS_QUESTION } },
          { ...(signal ? { signal } : {}), onUsage, logFields: { session_id: config.session_id }, mayDispatch: () => !screenshotsBlocked() });
        const runs = (a.search?.noul ?? 0) >= SEARCH_RUNS_MIN;
        if (searchSeen.size >= 8) searchSeen.clear();
        searchSeen.set(screen.shot.data, runs);
        return runs;
      },
      pageStill: async (before: ScrapeScreen, after: ScrapeScreen): Promise<boolean> => {
        if (readMode === "tree" || byokVision) return config.platform === "ios" || after.cannotScrollDown === true || (await mobile.deviceProfile(signal)).slowDragMs !== undefined;
        if (!before.shot || !after.shot || !treeShots.has(after.shot)) return true;
        const a = await jevAskEgress("scrape: page still", { before: before.shot, after: after.shot },
          { still: { type: "noul", instructions: PAGE_STILL_QUESTION } },
          { ...(signal ? { signal } : {}), onUsage, logFields: { session_id: config.session_id }, mayDispatch: () => !screenshotsBlocked() });
        return (a.still?.noul ?? 0) >= PAGE_STILL_MIN;
      },
      screenshot: () => phase("shot_ms", async (): Promise<string | null> => {
        if (treeRead) return treeRead.frame ? `data:${treeRead.frame.mimeType};base64,${treeRead.frame.data}` : null;
        const bytes = reader?.lastFrame();
        if (!bytes || bytes.length === 0) return null;
        return `data:image/png;base64,${bytes.toString("base64")}`;
      }),
      json: (schema: Record<string, unknown>, screen: { text: string; screens: number }) => phase("json_ms", async () => {
        const shot = screen.screens === 1 ? (treeRead ? treeRead.screen.shot : reader?.current()?.shot) : undefined;
        const answered: Record<string, unknown> = {};
        for (const call of jsonCalls(schema, screen.text)) {
          signal?.throwIfAborted();
          let failure = "";
          const result = await meteredWait(extract("scrape_json", call.fields, egress.project(call.state), {
            ...(signal && !onUsage ? { signal } : {}),
            timeoutMs: 20_000,
            logFields: { session_id: config.session_id },
            ...(shot ? { image: shot as JudgeImage } : {}),
            onUsage,
            onFailure: (error) => { failure = error; },
          }), signal, onUsage);
          if (!result) {
            const status = /^http_(\d+)$/u.exec(failure)?.[1];
            throw new Error(
              failure === "not_configured" ? "the model that reads fields did not answer (the extraction model is not configured on this service)"
              : status ? `the model that reads fields refused the request (HTTP ${status})`
              : `the model that reads fields did not answer${failure ? ` (${failure})` : ""}`,
            );
          }
          for (const name of Object.keys(call.fields)) {
            const answer = result.answers[name];
            answered[name] = answer && (answer.pNull === null || answer.pNull < 0.5) ? answer.value : null;
          }
        }
        return verifiedJson(schema, answered, screen.text);
      }),
    };
  }

  function videoIo(
    video: VideoReader,
    reader: ScreenReader,
    phase: <T>(key: "open_ms" | "stop_ms" | "read_ms" | "app_ms" | "tap_ms" | "scroll_ms" | "names_ms" | "json_ms" | "shot_ms" | "clip_ms" | "video_read_ms",
      work: () => Promise<T>) => Promise<T>,
    appId: string,
    onUsage: JudgeUsageSink | null = onJudgeUsage,
  ): VideoIo {
    let phone: ScrapeIo | undefined;
    const on = (signal: AbortSignal) => {
      signal.throwIfAborted();
      return (phone ??= addressGate(scrapeIo(reader, phase, signal, onUsage, { ocrOnly: true, noSettle: true }), appId, screenApp(phase, signal)));
    };
    const replied = (r: { ok: boolean; error?: string }) => ({ ok: r.ok, text: r.ok ? "" : egressText(r.error ?? "") ?? "the phone refused it" });
    const snapPagerFling = (dir: "down" | "up", from: number, W: number, H: number) => {
      const near = Math.round((from - 0.5) * H), far = Math.round(from * H);
      return { startX: Math.round(W / 2), startY: dir === "down" ? far : near, endX: Math.round(W / 2), endY: dir === "down" ? near : far,
        durationMs: 200, stealth: false };
    };
    const readStreamFrame = (signal: AbortSignal) => driver.guardedScreenRead({
      kind: "stream_frame",
      request: { sessionId: config.session_id, maxAgeMs: 2_000 },
      signal,
    }).catch((e: unknown) => {
      if (signal.aborted) throw e;
      return null;
    });
    const pictureProbe = video.pictureProbe;
    const audioFeatures = video.audioFeatures;
    const matchTranscript = video.matchTranscript;
    return {
      platform: config.platform,
      openApp: async (id, signal) => on(signal).openApp(id),
      stopApp: async (id, signal) => (await on(signal).stopApp?.(id)) ?? { ok: false, text: "this phone cannot stop apps" },
      read: async (signal, after) => on(signal).read(after === undefined ? true : { after }),
      tap: async (x, y, signal) => on(signal).tap(x, y),
      type: (text, signal) => phase("tap_ms", async () => replied(await mobile.interactEngine.fill({ text, clear: false, raw: true, capture: false, sendGateSkip: "mechanical", signal }))),
      pressKey: (key, signal) => phase("tap_ms", async () => replied(await mobile.interactEngine.press({ key, raw: true, capture: false, sendGateSkip: "mechanical", signal }))),
      ...(sessionCheckerProblem() ? {} : {
        locateBox: async (screen, target, purpose, signal) => {
          const ask = on(signal).ask;
          if (!ask || !screen.shot) return null;
          const found = await boxOnFrame(ask, `scrape: video ${purpose}`, screen.shot, screen.size.width, screen.size.height,
            { row: `Select ${target.describe} of \`screen\`.`, vis: `Is ${target.describe} visible in \`screen\`?` });
          return found.verdict === "found" ? { x: found.x, y: found.y } : null;
        },
      }),
      page: (dir, from, signal) => phase("scroll_ms", async () => {
        signal.throwIfAborted();
        const box = reader.size();
        if (!box || !(box.width > 0 && box.height > 0)) throw new Error("the screen's size is unknown, so the feed cannot be moved");
        const r = config.platform === "android"
          ? await mobile.interactEngine.swipe({ ...snapPagerFling(dir, from, box.width, box.height), raw: true, capture: false, reply: true, sendGateSkip: "mechanical", signal })
          : await mobile.interactEngine.scroll({ direction: dir, by: "device", size: box, tree: "", raw: true, capture: false, reply: true, sendGateSkip: "mechanical", signal });
        if (!r.ok) throw new Error(`the feed was not moved: ${egressText(r.error ?? "") ?? "the phone refused the swipe"}`);
      }),
      clip: (fromMs, seconds, signal) => phase("clip_ms", () =>
        video.cutClip(config.device_api_url, config.device_id, fromMs, seconds, signal)),
      readClip: (clip, profile, signal, query) => phase("video_read_ms", () =>
        video.readClip(clip, profile, { signal, onUsage, logFields: { session_id: config.session_id }, ...(query ? { query } : {}) })),
      readComments: (shot, profile, signal) => phase("video_read_ms", () =>
        video.readComments(shot, profile, { signal, onUsage, logFields: { session_id: config.session_id } })),
      ...(video.transcribeClip ? {
        transcribeClip: (clip, signal) => phase("video_read_ms", () =>
          video.transcribeClip!(clip, { signal, onUsage, logFields: { session_id: config.session_id } })),
      } : {}),
      ...(matchTranscript ? {
        matchTranscript: (transcript, stopWhen, signal) => phase("video_read_ms", () =>
          matchTranscript(transcript, stopWhen, { signal, onUsage, logFields: { session_id: config.session_id } })),
      } : {}),
      frameThumb: async (band, signal) => {
        const frame = await readStreamFrame(signal);
        return frame?.answered ? video.pictureThumb(frame.reply.data, band).catch(() => null) : null;
      },
      ...(pictureProbe ? {
        frameProbe: async (band, playbar, hint, signal) => {
          const frame = await readStreamFrame(signal);
          return frame?.answered ? pictureProbe(frame.reply.data, band, playbar, hint).catch(() => null) : null;
        },
      } : {}),
      ...(audioFeatures ? {
        audioFeatures: (fromMs, toMs, signal, maxWaitMs) =>
          audioFeatures(config.device_api_url, config.device_id, fromMs, toMs, signal, maxWaitMs),
      } : {}),
      now: () => Date.now(),
      sleep: async (ms, signal) => {
        if (await mobile.sleepWithAbort(ms, signal)) throw new Error("the scrape was stopped");
      },
      alarm: (atMs) => AbortSignal.timeout(Math.max(0, atMs - Date.now())),
    };
  }

  async function storeVideoFrames<D extends Pick<ScrapeDocument, "videos">>(document: D, store: ArtifactStore | null, firstPicture = 0): Promise<D> {
    const frames = document.videos?.flatMap((video) => video.frames ?? []) ?? [];
    if (frames.length === 0) return document;
    const { screenshotKeys: keys } = await storeScrapePictures(config.session_id, { screenshots: frames.map((frame) => frame.url ?? "") }, store,
      undefined, firstPicture);
    if (!keys) return document;
    let next = 0;
    return { ...document, videos: document.videos!.map((video) => video.frames === undefined ? video
      : { ...video, frames: video.frames.map(({ url: _inline, ...frame }) => ({ ...frame, screenshotKey: keys[next++]! })) }) } as D;
  }

  function documentOf(read: ScrapeRead, startedAt: number): TurnDocument;
  function documentOf(read: ScrapeRead, startedAt: number, address: { url: string; sourceURL: string }): ScrapeDocument;
  function documentOf(read: ScrapeRead, startedAt: number, address?: { url: string; sourceURL: string }): TurnDocument {
    return {
      ...(read.markdown !== undefined ? { markdown: read.markdown } : {}),
      ...(read.json !== undefined ? { json: read.json } : {}),
      ...(read.screenshot !== undefined ? { screenshot: read.screenshot } : {}),
      ...(read.screenshots !== undefined ? { screenshots: read.screenshots } : {}),
      ...(read.videos !== undefined ? { videos: read.videos } : {}),
      ...(read.warning !== undefined ? { warning: read.warning } : {}),
      metadata: {
        scrapeId: config.session_id,
        ...address,
        ...(read.title ? { title: read.title } : {}),
        ...(read.app ? { app: read.app } : {}),
        ...(config.device_id ? { device: config.device_id } : {}),
        ...(read.unverified ? { unverified: read.unverified } : {}),
        screensRead: read.screensRead,
        reachedEnd: read.reachedEnd,
        ...(read.videos !== undefined ? { videosRead: read.videos.length, videoSecondsWatched: read.videoSecondsWatched ?? 0 } : {}),
        durationMs: Date.now() - startedAt,
      },
    };
  }

  const BYOK_OPEN_SETTLE_MS = 1_500;
  const screenshotOnlyProblem = (formats: readonly ScrapeFormat[]): string | null => {
    const other = formats.find((f) => f !== "screenshot");
    if (other === undefined) return null;
    const name = typeof other === "string" ? other : other.type === "screenshot" ? "full-page screenshot" : other.type;
    return `unsupported_option: read screen returns the screen's picture alone, so it takes the screenshot format only, not ${name}; ` +
      "read hybrid returns markdown and screenshot";
  };
  async function byokScreenshotRead(app: string, signal?: AbortSignal): Promise<ScrapeRead> {
    if (screenshotsBlocked()) throw new Error(screenshotExposureError);
    const frame = await mobile.interactEngine.screenshot({ settle: true, signal });
    return { title: "", app, screensRead: 1, reachedEnd: false, tabs: [], moves: [], screenshot: `data:${frame.mimeType};base64,${frame.data}` };
  }
  async function byokScreenScrape(spec: ScrapeSpec, signal: AbortSignal): Promise<ScrapeRead> {
    const problem = screenshotOnlyProblem(spec.formats);
    if (problem) throw new Error(`${problem}. Nothing was sent`);
    const address = parseAddress(spec.url, spec.app);
    if ("web" in address || address.path.length > 0) {
      throw new Error(`unsupported_option: read screen opens an app's first screen only (app://<app>), so it does not follow ${spec.url}; ` +
        "read hybrid follows its steps. Nothing was sent");
    }
    const appId = resolveAppId(address.app, config.platform);
    const io = scrapeIo(null, (_key, work) => work(), signal, null);
    if (spec.freshLaunch && io.stopApp) await io.stopApp(appId);
    const opened = await io.openApp(appId);
    if (!opened.ok) throw new Error(`app_open_failed: ${appId} could not be opened: ${opened.text}`);
    if (await mobile.sleepWithAbort(BYOK_OPEN_SETTLE_MS, signal)) throw new Error("the scrape was stopped");
    await driver.guardedScreenRead({ kind: "foreground_match", expectedAppId: appId, signal });
    return byokScreenshotRead(appId, signal);
  }

  async function readTurnVideo(formats: ScrapeFormat[], options: Pick<ScrapeSpec, "maxSecondsPerVideo" | "captureCaptions">): Promise<TurnDocument> {
    if (readMode === "tree") throw new Error("unsupported_option: the video format watches the screen's picture, which read mode tree never reads");
    const video = videoReader();
    if (!video) throw new Error(VIDEO_UNSUPPORTED);
    const problem = video.configProblem();
    if (problem) throw new Error(`the video reader is not configured (${problem})`);
    if (!mobile.turnReader) throw new Error(mobile.NO_SCREEN_READER);
    const startedAt = Date.now();
    const signal = stopSignal;
    const app = foregroundId(await readPolicy.ask(signal).catch((e: unknown) => { if (signal?.aborted) throw e; return null; })) || knownApp() || "";
    if (!app && config.platform === "android") throw new Error("the phone did not name the app in front, so the video on its screen was not watched");
    const read = await video.watchCurrentVideo({ app, formats, ...options }, videoIo(video, mobile.turnReader, (_key, work) => work(), app, null),
      { origin: recordingStartedAt, deadline: recordingBudgetDeadlineMs, logFields: { session_id: config.session_id }, ...(signal ? { signal } : {}) });
    return storeVideoFrames(documentOf(read, startedAt), artifactStore(), startedAt);
  }

  async function readTurnDocument(formats: ScrapeFormat[]): Promise<TurnDocument> {
    if (formats.some(isVideoFormat)) return readTurnVideo(formats, interactTurn?.video ?? {});
    const treeOnly = readMode === "tree";
    if (treeOnly) {
      const unread = formats.find((f) => f !== "markdown");
      if (unread) {
        throw new Error(`unsupported_option: the ${typeof unread === "string" ? unread : unread.type} format is not read in read mode tree, ` +
          "which returns markdown only");
      }
    } else if (!mobile.turnReader && byokScreen) {
      const problem = screenshotOnlyProblem(formats);
      if (problem) throw new Error(problem);
      const at = Date.now();
      return storeScrapePictures(config.session_id, documentOf(await byokScreenshotRead(knownApp(), stopSignal), at),
        artifactStore(), undefined, at);
    } else if (!mobile.turnReader && !byokVision) throw new Error("this phone's screen cannot be read");
    const startedAt = Date.now();
    const signal = stopSignal;
    const io = treeOnly || !mobile.turnReader
      ? scrapeIo(null, (_key, work) => work(), signal, null, { tree: { app: knownApp() } })
      : scrapeIo(mobile.turnReader, (_key, work) => work(), signal, null);
    const read = await readDocument(await io.read(true), { formats, maxScreens: 1 }, io,
      { step: 0, segment: "the screen the turn ended on" }, signal);
    return storeScrapePictures(config.session_id, documentOf(read, startedAt),
      artifactStore(), undefined, startedAt);
  }
  let turnRead: ReturnType<typeof turnEnding> | undefined;

  async function openedPage(g: ScrapeIo, name: string, signal: AbortSignal | undefined, reached?: (screen: ScrapeScreen) => void) {
    const passcodeMayRiseAfterOpen = g.platform === "ios";
    const screen = await g.read(passcodeMayRiseAfterOpen);
    reached?.(screen);
    const heading = pageHeading(screen, g.platform);
    const title = screen.title.trim() || heading?.label.trim() || name;
    const page = await readPage(screen, g, SCRAPE_MAX_SCREENS, { step: 0, segment: name, picture: null, skipSearchCheck: true, ...(signal ? { signal } : {}) });
    const markdown = pageMarkdown(title, page.stops, g.platform, heading);
    return { markdown, lines: markdown.split("\n").slice(title ? 1 : 0), title, stops: page.stops.length, reachedEnd: page.reachedEnd };
  }

  async function crawlRun(spec: CrawlSpec, io: ScrapeIo, look: ScreenApp, attempt: string, signal?: AbortSignal) {
    const platform = io.platform;
    const start = parseAddress(spec.url);
    if ("web" in start) throw new Error(`"${spec.url}" is a web address; crawl follows app:// addresses only`);
    const want = resolveAppId(start.app, platform);
    const fromShot = readPolicy.modeFor(want) === "screen";
    const frontApp = () => readPolicy.ask(signal).catch((e: unknown) => { if (signal?.aborted) throw e; return null; });
    const front = platform === "ios" ? await frontApp() : null;
    let frontNamed = !!front && "bundleId" in front;
    const askFront = async () => foregroundId(await frontApp());
    const iosListingApp = platform !== "ios" ? undefined : () => (frontNamed ? askFront() : Promise.resolve(want));
    const listingApp = fromShot ? iosListingApp : undefined;
    const pageFront = !listingApp && (frontNamed || (!!front && "unsupported" in front && front.unsupported === "native"));
    const pageCheck = (): ScreenApp => {
      if (listingApp) return { ...look, app: async () => ({ id: await listingApp(), label: "" }) };
      if (!pageFront) return look;
      let asked = false;
      return { ...look, front: async () => {
        if (frontNamed) return askFront();
        if (asked) return "";
        asked = true;
        const answer = await frontApp();
        frontNamed = !!answer && "bundleId" in answer;
        return foregroundId(answer);
      } };
    };
    const walk = walkMap(appMap, want, platform, (t) => egress.project(t));
    const pageAt = new Map<string, RawScreen | null>();
    const parentOf = (url: string) => url.replace(/\/+$/u, "").replace(/\/[^/]*$/u, "");
    const checkerProblem = sessionCheckerProblem();
    if (checkerProblem && readMode !== "tree") {
      console.warn(`[crawl] refused: the screen checker is not configured (${checkerProblem})`);
      throw new Error("crawl_unavailable: the screen checker is not configured");
    }
    const popupOf = mobile.interruptionLookFor(signal);
    const closed: string[] = [];
    const guard = crawlTapGuard();
    const gated = (gate: CrawlGate): ScrapeIo => interruptionScrapeIo(gatedIo({ ...io, reached: walk.reached }, gate, pageCheck()), spec.haltOnInterruption, closed, popupOf);
    const write = crawlPageWriter(attempt, crawlPageStore());
    return mobile.crawlHandle.crawl(spec, {
      app: want,
      fromShot,
      ...(iosListingApp ? { listingApp: iosListingApp } : {}),
      root: async (gate, firstScreen): Promise<PageRead> => {
        const r = await runScrapeTask({ url: spec.url, formats: ["markdown"], ...(firstScreen ? { maxScreens: 1 } : {}),
          ...(spec.freshLaunch ? { freshLaunch: true } : {}) }, gated(gate), signal, guard);
        pageAt.set(spec.url.replace(/\/+$/u, ""), walk.last());
        return { markdown: r.markdown ?? "", title: r.title, screensRead: r.screensRead, reachedEnd: r.reachedEnd, tabs: r.tabs, popups: closed.splice(0) };
      },
      page: async (row, gate, top): Promise<PageRead> => {
        const g = gated(gate);
        const { markdown, title, stops, reachedEnd } = await openedPage(g, row.name, signal, (screen) => {
          walk.reached(screen, row.name, pageAt.get(parentOf(row.url)) ?? null);
          pageAt.set(row.url, walk.last());
        });
        if (top && stops > 1) await toListTop(await g.read(true), g, [], row.name, signal, 0, false);
        return { markdown, title, screensRead: stops, reachedEnd, popups: closed.splice(0) };
      },
      tab: (name, gate) => tapTab(name, gated(gate), signal, guard),
      ...(pageFront ? {
        owned: async (gate: CrawlGate) => {
          if (!frontNamed) return;
          const seen = await look.app();
          gate.check(seen.id, seen.label);
        },
      } : {}),
      write,
      now: () => new Date().toISOString(),
      keepFrame: (image) => mobile.keepMapShotUploaded(image, "the list where the crawl stopped", mobile.allocateReplayStepIndex()),
      loadFrame: async (continues, frame) => {
        const store = artifactStore(), id = /^[0-9a-f-]{8,64}$/iu;
        if (!store || !id.test(continues) || !id.test(frame)) return null;
        const res = await store.get(`sessions/${continues}/screenshots/${frame}.png`, { signal: AbortSignal.timeout(20_000) });
        if (!res.ok) return null;
        const data = res.data, type = res.contentType?.split(";")[0]!.trim().toLowerCase();
        const mimeType = type?.startsWith("image/") ? type : data[0] === 0xff && data[1] === 0xd8 ? "image/jpeg" : "image/png";
        return { data: data.toString("base64"), mimeType };
      },
    }, signal);
  }

  return {
    clipboardText, setClipboardText, listNotifications, addressIo, readTurnDocument, openedPage,
    judgedIo, videoIo,
    get turnRead() { return turnRead; },
    set turnRead(value: typeof turnRead) { turnRead = value; },
  };
}
