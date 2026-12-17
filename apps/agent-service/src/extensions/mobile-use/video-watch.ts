import { Type } from "typebox";
import type { JudgeUsageSink } from "@lusor/local/judge";
import { foregroundId } from "@lusor/local/device-driver";
import { meteredVia } from "@lusor/local/metered";
import type { ReadMode } from "@lusor/local/read-gate";
import { modelProvider } from "../../model-provider.js";
import type { ScrapeVideo, WatchEndReason } from "../../scrape.js";
import { VIDEO_UNSUPPORTED, videoReader, type VideoReader } from "../../video.js";
import type { VideoIo } from "../../video-types.js";
import { ProgressField, type ProgressFieldInput } from "./arguments.js";
import { setWatchVideoAvailable, toolSnippet } from "./prompt.js";
import type { MobileSession } from "./session.js";

export const WATCH_VIDEO_MIN_SECONDS = 5;
export const WATCH_VIDEO_DEFAULT_SECONDS = 300;
export const WATCH_VIDEO_MAX_SECONDS = 600;
const WATCH_VIDEO_DEADLINE_BUFFER_SECONDS = 30;
const WATCH_VIDEO_MAX_TEXT_CHARS = 24_000;
const WATCH_VIDEO_MAX_MARKDOWN_CHARS = 6_000;

export type WatchVideoComment = {
  author: string;
  text: string;
  likes: string | null;
  isCreator: boolean;
};

export type WatchVideoPayload = {
  creator: string | null;
  handle: string | null;
  displayName: string | null;
  caption: string | null;
  transcript: string | null;
  scenes: string[];
  onScreenText: string[];
  audioTitle: string | null;
  likes: string | null;
  comments: string | null;
  topComments: WatchVideoComment[];
  watchedSeconds: number;
  completedLoop: boolean;
  answer: string | null;
  match: boolean | null;
  markdown?: string;
  warning?: string;
  stopped?: string;
  unverified?: string[];
};

export function clampWatchMaxSeconds(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return WATCH_VIDEO_DEFAULT_SECONDS;
  return Math.min(WATCH_VIDEO_MAX_SECONDS, Math.max(WATCH_VIDEO_MIN_SECONDS, Math.floor(raw)));
}

export function canWatchVideo(input: {
  deviceless: boolean;
  readMode: ReadMode;
  byokVision?: boolean;
  deviceApiUrl: string;
  deviceId: string;
  hasCustomDriver?: boolean;
  hasScreenReader: boolean;
  video?: VideoReader | null;
}): boolean {
  if (input.deviceless || input.readMode === "tree" || input.byokVision || input.hasCustomDriver) return false;
  if (!input.deviceApiUrl.trim() || !input.deviceId.trim()) return false;
  if (!input.hasScreenReader) return false;
  const video = input.video === undefined ? videoReader() : input.video;
  return video !== null && video.configProblem() === null;
}

const CLIP_UNAVAILABLE_RE = /\b(?:no_stream|no_picture|HTTP 404|HTTP 409|unsupported_option)\b|could not be cut into a clip|video reader is not configured/i;
const STILL_VIDEO_RE = /stayed still|no video was playing/i;

function formatWatchSummary(
  payload: WatchVideoPayload,
  maxSeconds: number,
  includeTranscript: boolean,
  watchEnd?: WatchEndReason,
): string {
  const loopStatus = payload.completedLoop
    ? "full playback/loop verified (completedLoop=true)"
    : watchEnd === "match"
      ? "stopped early: stopWhen matched (completedLoop=false; full playback/loop not verified)"
      : payload.stopped
        ? `stopped early: ${payload.stopped} (completedLoop=false; full playback/loop not verified)`
        : payload.watchedSeconds >= maxSeconds
          ? `reached maxSeconds=${maxSeconds} cap (completedLoop=false; full playback/loop not verified)`
          : `stopped before maxSeconds=${maxSeconds} cap (completedLoop=false; full playback/loop not verified by reader)`;

  const lines: string[] = [`Watched video for ${payload.watchedSeconds}s: ${loopStatus}.`];
  if (payload.creator) lines.push(`Creator: ${payload.creator}`);
  if (payload.caption) lines.push(`Caption: ${payload.caption}`);
  if (payload.transcript) lines.push(`Transcript: ${payload.transcript}`);
  else if (includeTranscript) lines.push("Transcript: (none)");
  if (payload.scenes.length) lines.push(`Scenes: ${payload.scenes.join(" | ")}`);
  if (payload.onScreenText.length) lines.push(`On-screen text: ${payload.onScreenText.join(" | ")}`);
  if (payload.audioTitle) lines.push(`Audio: ${payload.audioTitle}`);
  if (payload.answer) lines.push(`Answer: ${payload.answer}`);
  if (payload.match !== null) lines.push(`Match: ${String(payload.match)}`);
  if (payload.likes || payload.comments) {
    lines.push(`Counts: likes=${payload.likes ?? "unknown"}, comments=${payload.comments ?? "unknown"}`);
  }
  if (payload.topComments.length) {
    lines.push(
      `Top comments (${payload.topComments.length}): ${payload.topComments.map((c) => `${c.author}: ${c.text}`).join(" | ")}`,
    );
  }
  if (payload.unverified?.length) lines.push(`Unverified: ${payload.unverified.join(", ")}`);
  if (payload.warning) lines.push(`Warning: ${payload.warning}`);
  if (payload.markdown) {
    const clippedMarkdown = payload.markdown.length > WATCH_VIDEO_MAX_MARKDOWN_CHARS
      ? `${payload.markdown.slice(0, WATCH_VIDEO_MAX_MARKDOWN_CHARS)}…[truncated]`
      : payload.markdown;
    lines.push(`Markdown:\n${clippedMarkdown}`);
  }
  const combined = `${lines.join("\n")}\n\n${JSON.stringify(payload)}`;
  return combined.length > WATCH_VIDEO_MAX_TEXT_CHARS
    ? `${combined.slice(0, WATCH_VIDEO_MAX_TEXT_CHARS)}…[truncated]`
    : combined;
}

export function registerVideoWatch(mobile: MobileSession): boolean {
  const {
    config, readMode, byokVision, pictureReader, deviceDriver, registerToolMU,
    processProgressField, screenshotsBlocked, screenshotExposureResult, readPolicy,
    knownApp, onJudgeUsage, recordingStartedAt, sessionStartedAt, recordingBudgetDeadlineMs, stopSignal,
    egress, console,
  } = mobile;

  const available = canWatchVideo({
    deviceless: config.deviceless,
    readMode,
    byokVision,
    deviceApiUrl: config.device_api_url,
    deviceId: config.device_id,
    hasCustomDriver: deviceDriver !== undefined,
    hasScreenReader: pictureReader !== null,
  });
  setWatchVideoAvailable(config, available);
  if (!available) return false;

  registerToolMU({
    name: "watch_video",
    label: "Watch Video",
    promptSnippet: toolSnippet("watch_video"),
    description:
      toolSnippet("watch_video") +
      " Watches the active video straight through and stops automatically as soon as it finishes one loop, without pausing, swiping, tapping comments, or expanding captions unless enabled. " +
      "Omit maxSeconds (default 300s) or pass up to 600s when watching until it loops; never cap maxSeconds to a search-grid preview countdown or guess a short duration. " +
      "Keep includeComments and expandCaption false when asked not to interact with the post. " +
      "Check completedLoop in the result before claiming full playback or a loop was observed.",
    parameters: Type.Object({
      maxSeconds: Type.Optional(Type.Number({
        description: `Max seconds to watch (default ${WATCH_VIDEO_DEFAULT_SECONDS}, max ${WATCH_VIDEO_MAX_SECONDS}). Omit when watching until the video loops because watch_video stops automatically on the first loop; never cap to a search-grid preview countdown.`,
      })),
      prompt: Type.Optional(Type.String({
        description: "Optional question to answer from what the video shows or says.",
      })),
      stopWhen: Type.Optional(Type.String({
        description: "Optional condition to stop watching early once the video shows it.",
      })),
      includeTranscript: Type.Optional(Type.Boolean({
        description: "Include audio transcript (default true).",
      })),
      includeComments: Type.Optional(Type.Boolean({
        description: "Tap comments to read top comments after watching (default false; keep false when asked not to interact with the post).",
      })),
      expandCaption: Type.Optional(Type.Boolean({
        description: "Tap 'more' to expand a truncated caption (default false; keep false when asked not to interact with the post).",
      })),
      progress: Type.Optional(ProgressField),
    }),
    async execute(_toolCallId, params, signal) {
      const fail = (message: string, reason: string) => ({
        content: [{ type: "text" as const, text: `watch_video failed: ${egress.project(message)}` }],
        details: { error: true, reason },
      });

      await processProgressField(params.progress as ProgressFieldInput);
      if (screenshotsBlocked()) return screenshotExposureResult();

      const balanceCapHit = (): boolean => {
        if (config.balance_cap_usd === null) return false;
        if (mobile.requestAudit?.capReachedBy) return mobile.requestAudit.capReachedBy(0);
        const elapsedSecs = (Date.now() - sessionStartedAt) / 1_000;
        return modelProvider().balanceCapReached({
          standardUsd: mobile.estimatedCostUsd - mobile.frontierCostUsd,
          frontierUsd: mobile.frontierCostUsd,
          standardCapUsd: config.balance_cap_usd,
          frontierCapUsd: config.frontier_balance_cap_usd ?? config.balance_cap_usd,
          customerKeyUsd: mobile.customerKeyCostUsd,
          byokFeeCapUsd: config.byok_fee_balance_cap_usd,
          minutes: [
            { secs: Math.max(0, elapsedSecs - (config.phone_pool_remaining_secs ?? 0)), capSecs: config.phone_balance_cap_secs },
            { secs: config.recording_enabled ? Math.max(0, elapsedSecs - (config.video_pool_remaining_secs ?? 0)) : 0, capSecs: config.video_balance_cap_secs },
          ],
          capCredits: config.balance_cap_credits,
        });
      };

      const spendCapHit = (): boolean =>
        mobile.spendCapStopped
        || balanceCapHit()
        || (Number.isFinite(config.max_session_cost)
          && config.max_session_cost > 0
          && mobile.estimatedCostUsd + mobile.customerKeyCostUsd > config.max_session_cost);

      if (spendCapHit()) {
        return fail(
          config.credit_limit ? "the task reached its maxCredits limit" : "the workspace is out of credits",
          config.credit_limit ? "credit_limit_reached" : "credits_exhausted",
        );
      }
      if (readMode === "tree" || readPolicy.base === "tree") {
        return fail("watching video reads the screen's picture, which read mode tree never reads", "tree_mode");
      }
      if (config.deviceless || !config.device_api_url.trim() || !config.device_id.trim()) {
        return fail("video clip capture is unavailable on this session; do not retry watch_video in a loop", "video_unavailable");
      }
      if (mobile.picturesGone || mobile.streamStop) {
        return fail(
          `${mobile.streamStop?.message ?? "the phone's screen stream is unavailable"}; do not retry watch_video in a loop`,
          "stream_unavailable",
        );
      }
      const video = videoReader();
      if (!video) return fail(VIDEO_UNSUPPORTED, "video_unavailable");
      const problem = video.configProblem();
      if (problem) return fail(`the video reader is not configured (${problem})`, "video_unavailable");
      const reader = mobile.pictureReader;
      if (!reader) return fail(mobile.NO_SCREEN_READER, "video_unavailable");

      const clampedMaxSeconds = clampWatchMaxSeconds(params.maxSeconds);
      const includeTranscript = params.includeTranscript !== false;
      const includeComments = params.includeComments === true;
      const expandCaption = params.expandCaption === true;
      const promptText = params.prompt ? egress.project(params.prompt.trim()) : "";
      const stopWhenText = params.stopWhen ? egress.project(params.stopWhen.trim()) : "";

      const capAbort = new AbortController();
      const signals: AbortSignal[] = [capAbort.signal];
      if (signal) signals.push(signal);
      if (stopSignal) signals.push(stopSignal);
      const watchSignal = AbortSignal.any(signals);
      if (watchSignal.aborted) return fail("stopped (the run was stopped)", "aborted");

      const startedAt = Date.now();
      let app = "";
      let blockedAbort = false;
      try {
        const front = foregroundId(
          await readPolicy.ask(watchSignal).catch((e: unknown) => {
            if (watchSignal.aborted) throw e;
            return null;
          }),
        );
        app = front || knownApp() || mobile.interactEngine?.currentRead?.app || "";
        if (!app && config.platform === "android") {
          return fail("the phone did not name the app in front, so the video on its screen was not watched", "unknown_app");
        }
        if (screenshotsBlocked()) return screenshotExposureResult();

        const toolDeadline = Date.now() + (clampedMaxSeconds + WATCH_VIDEO_DEADLINE_BUFFER_SECONDS) * 1_000;
        const deadline = Number.isFinite(recordingBudgetDeadlineMs) && recordingBudgetDeadlineMs > 0
          ? Math.min(recordingBudgetDeadlineMs, toolDeadline)
          : toolDeadline;

        const watchedUsage = meteredVia<JudgeUsageSink>((record) => {
          onJudgeUsage(record);
          if (screenshotsBlocked()) {
            blockedAbort = true;
            capAbort.abort(new Error("screenshots_blocked"));
            return;
          }
          if (spendCapHit()) capAbort.abort(new Error("spend_cap_reached"));
        }, onJudgeUsage);

        const rawIo = mobile.videoIo(video, reader, (_key, work) => work(), app, watchedUsage);
        const guard = (): void => {
          if (screenshotsBlocked()) {
            blockedAbort = true;
            capAbort.abort(new Error("screenshots_blocked"));
            throw new Error("screenshots_blocked");
          }
          if (spendCapHit()) {
            capAbort.abort(new Error("spend_cap_reached"));
            throw new Error("spend_cap_reached");
          }
        };
        const { transcribeClip, matchTranscript, readComments, locateBox, frameProbe, audioFeatures } = rawIo;
        const guardedIo: VideoIo = {
          ...rawIo,
          read: async (sig, after) => {
            guard();
            return rawIo.read(sig, after);
          },
          clip: async (fromMs, seconds, sig) => {
            guard();
            return rawIo.clip(fromMs, seconds, sig);
          },
          readClip: async (clip, profile, sig, query) => {
            guard();
            return rawIo.readClip(clip, profile, sig, query);
          },
          frameThumb: async (band, sig) => {
            guard();
            return rawIo.frameThumb(band, sig);
          },
          ...(transcribeClip ? {
            transcribeClip: async (clip, sig) => {
              guard();
              return transcribeClip(clip, sig);
            },
          } : {}),
          ...(matchTranscript ? {
            matchTranscript: async (transcript, stopWhen, sig) => {
              guard();
              return matchTranscript(transcript, stopWhen, sig);
            },
          } : {}),
          ...(readComments ? {
            readComments: async (shot, profile, sig) => {
              guard();
              return readComments(shot, profile, sig);
            },
          } : {}),
          ...(locateBox ? {
            locateBox: async (screen, target, purpose, sig) => {
              guard();
              return locateBox(screen, target, purpose, sig);
            },
          } : {}),
          ...(frameProbe ? {
            frameProbe: async (band, playbar, hint, sig) => {
              guard();
              return frameProbe(band, playbar, hint, sig);
            },
          } : {}),
          ...(audioFeatures ? {
            audioFeatures: async (fromMs, toMs, sig, maxWaitMs) => {
              guard();
              return audioFeatures(fromMs, toMs, sig, maxWaitMs);
            },
          } : {}),
        };

        const videoFormat: ScrapeVideo = {
          type: "video",
          includeTranscript,
          includeComments,
          ...(promptText ? { prompt: promptText } : {}),
          ...(stopWhenText ? { stopWhen: stopWhenText } : {}),
        };

        const read = await video.watchCurrentVideo(
          {
            app,
            formats: [videoFormat],
            maxSecondsPerVideo: clampedMaxSeconds,
            captureCaptions: expandCaption,
          },
          guardedIo,
          {
            origin: recordingStartedAt,
            deadline,
            signal: watchSignal,
            logFields: { session_id: config.session_id, tool: "watch_video" },
          },
        );

        if (blockedAbort || screenshotsBlocked()) return screenshotExposureResult();
        const entry = read.videos?.[0];
        if (!entry) return fail("no video was watched", "no_video");
        if (read.watchEnd === "still") {
          console.info(`[watch-video] ${JSON.stringify({
            session_id: config.session_id,
            ok: false,
            app: egress.project(app),
            ms: Date.now() - startedAt,
            error: "no_playing_video",
          })}`);
          return fail(
            "the screen's picture stayed still while it was watched, so no video was playing. Confirm the video is actively playing before calling watch_video again.",
            "no_playing_video",
          );
        }

        const watchedSeconds = read.videoSecondsWatched
          ?? Math.max(0, Math.ceil((entry.endMs - entry.startMs) / 1_000));
        const rawPayload: WatchVideoPayload = {
          creator: entry.handle || entry.displayName || null,
          handle: entry.handle ?? null,
          displayName: entry.displayName ?? null,
          caption: entry.caption ?? null,
          transcript: entry.transcript ?? null,
          scenes: entry.scenes ?? [],
          onScreenText: entry.onScreenText ?? [],
          audioTitle: entry.audioTitle ?? null,
          likes: entry.likes ?? null,
          comments: entry.comments ?? null,
          topComments: (entry.topComments ?? []).map((c) => ({
            author: c.author,
            text: c.text,
            likes: c.likes,
            isCreator: c.isCreator,
          })),
          watchedSeconds,
          completedLoop: read.watchEnd === "loop",
          answer: entry.answer ?? null,
          match: entry.match ?? null,
          ...(read.markdown !== undefined ? { markdown: read.markdown } : {}),
          ...(read.warning ? { warning: read.warning } : {}),
          ...(read.stopped ? { stopped: read.stopped } : {}),
          ...(read.unverified?.length ? { unverified: read.unverified } : {}),
        };
        const payload = egress.project(rawPayload);
        const safeApp = egress.project(app);
        const wallMs = Date.now() - startedAt;
        console.info(`[watch-video] ${JSON.stringify({
          session_id: config.session_id,
          ok: true,
          app: safeApp,
          watched_s: payload.watchedSeconds,
          completed_loop: payload.completedLoop,
          ms: wallMs,
        })}`);

        return {
          content: [{ type: "text" as const, text: formatWatchSummary(payload, clampedMaxSeconds, includeTranscript, read.watchEnd) }],
          structuredContent: payload,
          details: {
            ok: true,
            app: safeApp,
            watchedSeconds: payload.watchedSeconds,
            completedLoop: payload.completedLoop,
            ...(payload.stopped ? { stopped: payload.stopped } : {}),
            wall_ms: wallMs,
          },
        };
      } catch (error) {
        if (blockedAbort || screenshotsBlocked()) return screenshotExposureResult();
        if (capAbort.signal.aborted) {
          return fail(
            config.credit_limit ? "stopped because the task reached its maxCredits limit" : "stopped because the workspace is out of credits",
            config.credit_limit ? "credit_limit_reached" : "credits_exhausted",
          );
        }
        if (signal?.aborted || stopSignal?.aborted) {
          return fail("stopped (the run was stopped)", "aborted");
        }
        const rawMessage = error instanceof Error ? error.message : String(error);
        const safeMessage = egress.project(rawMessage);
        console.info(`[watch-video] ${JSON.stringify({
          session_id: config.session_id,
          ok: false,
          app: egress.project(app),
          ms: Date.now() - startedAt,
          error: safeMessage.slice(0, 300),
        })}`);
        if (CLIP_UNAVAILABLE_RE.test(rawMessage)) {
          return fail(
            `${safeMessage}. Video clip watching is unavailable on this device right now; do not retry watch_video in a loop.`,
            "video_unavailable",
          );
        }
        if (STILL_VIDEO_RE.test(rawMessage)) {
          return fail(
            `${safeMessage}. Confirm the video is actively playing before calling watch_video again.`,
            "no_playing_video",
          );
        }
        return fail(safeMessage, "watch_failed");
      }
    },
  });

  return true;
}
