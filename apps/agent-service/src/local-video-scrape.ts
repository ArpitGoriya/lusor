import { randomUUID } from "node:crypto";
import { join, relative } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { foregroundId, type DeviceDriver, type FrameOutcome, type StreamFrameRequest } from "@lusor/local/device-driver";
import { pinnedFileConfinement } from "@lusor/local/file-confinement";
import { localSessionDir, LocalStepRecorder } from "@lusor/local/local-recorder";
import { LocalVideoClipCapture, type LocalClipAudio, type LocalClipFrame, type LocalVideoClipOptions } from "@lusor/local/local-video-clip";
import { createGuardedPhoneDriver } from "./device-driver-factory.js";
import { watchLocalVideoLoop, type LocalAudioFeaturesProvider, type LocalFrameDecoder } from "./local-video-loop.js";
import type { GuardedPhoneDriver } from "./screen-guard.js";
import {
  isVideoFormat, launchRefused, parseAddress, resolveAppId, ScrapeAddressError, type ScrapeAddress, type ScrapeDocument, type ScrapeSpec, type ScrapeVideo,
} from "./scrape.js";
import { codedFailure, failureCodeOf } from "./task-error.js";
import type { QueryFields, VideoQuery, VideoTranscript, VideoTranscriptChunk, WatchedVideo } from "./video-types.js";

export const MAX_SECONDS_DEFAULT = 15;
export const MAX_SECONDS_MIN = 4;
export const MAX_SECONDS_LIMIT = 60;

const OPENAI_BASE_URL = "https://api.openai.com/v1";
const OPENAI_VISION_MODEL = "gpt-4o-mini";
const OPENAI_TRANSCRIBER_MODEL = "whisper-1";
const MODEL_TIMEOUT_MS = 60_000;
const APP_SETTLE_MS = 2500;
const SWIPE_SETTLE_MS = 800;
const SWIPE_MS = 200;
const SWIPE_FROM = 0.65;
const SWIPE_TO = 0.15;
const IOS_POINT_SCALE = 3;
const ANSWER_MAX = 2000;
const LIST_MAX = 20;
const SCENES_MAX = 5;

export const VIDEO_READER_ENV =
  "LUSOR_VIDEO_READER_BASE_URL, LUSOR_VIDEO_READER_API_KEY and LUSOR_VIDEO_READER_MODEL";

type Env = Record<string, string | undefined>;

export interface VideoModelConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  language?: string;
}

function envText(env: Env, name: string): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

function checkedBase(raw: string, name: string): string {
  let url: URL | undefined;
  try {
    url = new URL(raw);
  } catch {
    url = undefined;
  }
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) {
    throw new Error(`${name} must be an http:// or https:// address with no user name or password`);
  }
  return raw.replace(/\/+$/, "");
}

/**
 * The vision model that reads each clip's still frames, from the first source that is set:
 * `LUSOR_VIDEO_READER_BASE_URL`, `LUSOR_VIDEO_READER_API_KEY` and `LUSOR_VIDEO_READER_MODEL` (the base URL defaults to
 * OpenAI's, the key to `OPENAI_API_KEY`); then `LUSOR_JUDGE_BASE_URL`, `LUSOR_JUDGE_API_KEY` and `LUSOR_JUDGE_MODEL` when all
 * three are set; then `OPENAI_API_KEY` with `gpt-4o-mini`. The endpoint must answer OpenAI's `/chat/completions` with images.
 */
export function videoReaderConfig(env: Env = process.env): VideoModelConfig | { problem: string } {
  const readerBase = envText(env, "LUSOR_VIDEO_READER_BASE_URL");
  const readerKey = envText(env, "LUSOR_VIDEO_READER_API_KEY");
  const readerModel = envText(env, "LUSOR_VIDEO_READER_MODEL");
  const openaiKey = envText(env, "OPENAI_API_KEY");
  try {
    if (readerBase || readerKey || readerModel) {
      const baseUrl = checkedBase(readerBase ?? OPENAI_BASE_URL, "LUSOR_VIDEO_READER_BASE_URL");
      const apiKey = readerKey ?? openaiKey;
      const model = readerModel ?? (readerBase ? undefined : OPENAI_VISION_MODEL);
      if (apiKey && model) return { baseUrl, apiKey, model };
      const missing = [...(apiKey ? [] : ["LUSOR_VIDEO_READER_API_KEY"]), ...(model ? [] : ["LUSOR_VIDEO_READER_MODEL"])];
      return { problem: `set ${missing.join(" and ")} along with the other LUSOR_VIDEO_READER_* variables` };
    }
    const judgeBase = envText(env, "LUSOR_JUDGE_BASE_URL");
    const judgeKey = envText(env, "LUSOR_JUDGE_API_KEY");
    const judgeModel = envText(env, "LUSOR_JUDGE_MODEL");
    if (judgeBase && judgeKey && judgeModel) return { baseUrl: checkedBase(judgeBase, "LUSOR_JUDGE_BASE_URL"), apiKey: judgeKey, model: judgeModel };
  } catch (err) {
    return { problem: err instanceof Error ? err.message : String(err) };
  }
  if (openaiKey) return { baseUrl: OPENAI_BASE_URL, apiKey: openaiKey, model: OPENAI_VISION_MODEL };
  return {
    problem: `reading a video needs your own vision model: set ${VIDEO_READER_ENV} (any OpenAI-compatible /chat/completions ` +
      "endpoint that accepts images), or OPENAI_API_KEY",
  };
}

/**
 * The speech transcriber, or null when no key is set: `LUSOR_VIDEO_TRANSCRIBER_API_KEY` (else `OPENAI_API_KEY`) at
 * `LUSOR_VIDEO_TRANSCRIBER_BASE_URL` (default OpenAI's) with `LUSOR_VIDEO_TRANSCRIBER_MODEL` (default `whisper-1`) and the
 * optional `LUSOR_VIDEO_TRANSCRIBER_LANGUAGE`. The endpoint must answer OpenAI's `/audio/transcriptions`.
 */
export function videoTranscriberConfig(env: Env = process.env): VideoModelConfig | { problem: string } | null {
  const apiKey = envText(env, "LUSOR_VIDEO_TRANSCRIBER_API_KEY") ?? envText(env, "OPENAI_API_KEY");
  if (!apiKey) return null;
  try {
    const baseUrl = checkedBase(envText(env, "LUSOR_VIDEO_TRANSCRIBER_BASE_URL") ?? OPENAI_BASE_URL, "LUSOR_VIDEO_TRANSCRIBER_BASE_URL");
    const language = envText(env, "LUSOR_VIDEO_TRANSCRIBER_LANGUAGE");
    return { baseUrl, apiKey, model: envText(env, "LUSOR_VIDEO_TRANSCRIBER_MODEL") ?? OPENAI_TRANSCRIBER_MODEL, ...(language ? { language } : {}) };
  } catch (err) {
    return { problem: err instanceof Error ? err.message : String(err) };
  }
}

interface ClipReading extends QueryFields {
  handle: string | null;
  displayName: string | null;
  caption: string | null;
  likes: string | null;
  comments: string | null;
  scenes: string[];
  onScreenText: string[];
  audioTitle: string | null;
}

const READER_SYSTEM = "You read clips of a phone's vertical video feed. You get still frames taken in order from one clip. " +
  "Reply with one JSON object only: no prose and no code fence.";

function readerRequest(query: VideoQuery): string {
  const fields = [
    '"handle": the creator\'s @handle or account username when actually shown on screen (for example on Instagram Reels or YouTube Shorts), or null when only a display name is shown (such as on TikTok feeds)',
    '"displayName": the creator\'s display name when shown instead of or alongside an @handle (for example the bottom-left creator line on TikTok feeds), or null',
    '"caption": the post\'s caption as shown, or null when the post shows none; never invent one',
    '"likes": the like count as shown, for example "12.3K", or null',
    '"comments": the comment count as shown, or null',
    `"scenes": up to ${SCENES_MAX} short phrases for what the video picture shows, in order`,
    '"onScreenText": lines of text drawn over the video picture, leaving out the app\'s own buttons, tabs and counts',
    '"audioTitle": the title of the post\'s sound or song as the app shows it, or null',
  ];
  if (query.prompt) fields.push(`"answer": a short answer to this request about the video, or null when the frames cannot answer it: ${JSON.stringify(query.prompt)}`);
  if (query.schema) fields.push(`"extracted": an object that matches this JSON schema, filled from the video, or null: ${JSON.stringify(query.schema)}`);
  const condition = query.stopWhen ?? query.prompt;
  if (condition) fields.push(`"match": true when the video fits ${JSON.stringify(condition)}, false when it does not, null when the frames cannot tell`);
  return `Read the post these frames show and return these keys:\n${fields.map((f) => `- ${f}`).join("\n")}`;
}

function text(value: unknown, max = ANSWER_MAX): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

function textList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => text(item, 500)).filter((item): item is string => item !== null))].slice(0, max);
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function jsonObject(content: string): Record<string, unknown> | null {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return record(JSON.parse(content.slice(start, end + 1)));
  } catch {
    return null;
  }
}

function messageText(body: unknown): string {
  const choices = record(body)?.choices;
  const content = Array.isArray(choices) ? record(record(choices[0])?.message)?.content : undefined;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => {
    const said = record(part)?.text;
    return typeof said === "string" ? said : "";
  }).join("");
}

async function modelCall(url: string, init: RequestInit, signal: AbortSignal, fetchImpl: typeof fetch): Promise<unknown> {
  const response = await fetchImpl(url, { ...init, redirect: "manual", signal: AbortSignal.any([signal, AbortSignal.timeout(MODEL_TIMEOUT_MS)]) });
  if (response.type === "opaqueredirect" || (response.status >= 300 && response.status <= 399)) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`${new URL(url).pathname} answered with a redirect (${response.status || "opaque"}); redirects are refused so the phone's frames and audio are never sent to another address`);
  }
  const raw = await response.text();
  if (!response.ok) throw new Error(`${new URL(url).pathname} answered ${response.status}: ${raw.replace(/\s+/g, " ").trim().slice(0, 200)}`);
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`${new URL(url).pathname} answered something that is not JSON`);
  }
}

async function readClip(
  config: VideoModelConfig,
  frames: readonly LocalClipFrame[],
  query: VideoQuery,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<ClipReading> {
  const body = {
    model: config.model,
    temperature: 0,
    messages: [
      { role: "system", content: READER_SYSTEM },
      {
        role: "user",
        content: [
          { type: "text", text: readerRequest(query) },
          ...frames.map((frame) => ({ type: "image_url", image_url: { url: `data:image/png;base64,${Buffer.from(frame.png).toString("base64")}` } })),
        ],
      },
    ],
  };
  const answer = await modelCall(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }, signal, fetchImpl);
  const read = jsonObject(messageText(answer));
  if (!read) throw new Error("the vision model's answer holds no JSON object");
  const extracted = record(read.extracted);
  return {
    handle: text(read.handle, 200),
    displayName: text(read.displayName, 200),
    caption: text(read.caption),
    likes: text(read.likes, 50),
    comments: text(read.comments, 50),
    scenes: textList(read.scenes, SCENES_MAX),
    onScreenText: textList(read.onScreenText, LIST_MAX),
    audioTitle: text(read.audioTitle, 300),
    ...(query.prompt ? { answer: text(read.answer) } : {}),
    ...(query.schema ? { extracted } : {}),
    ...(query.stopWhen ?? query.prompt ? { match: typeof read.match === "boolean" ? read.match : null } : {}),
  };
}

const tenth = (seconds: number) => Math.round(seconds * 10) / 10;

async function transcribe(
  config: VideoModelConfig,
  audio: LocalClipAudio,
  seconds: number,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<VideoTranscript | null> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio.bytes)], { type: audio.mimeType }), audio.filename);
  form.append("model", config.model);
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "segment");
  if (config.language) form.append("language", config.language);
  const answer = record(await modelCall(`${config.baseUrl}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}` },
    body: form,
  }, signal, fetchImpl));
  const segments = Array.isArray(answer?.segments) ? answer.segments.map(record) : null;
  if (!segments) {
    const said = text(answer?.text);
    return said ? { text: said, chunks: [] } : null;
  }
  const chunks: VideoTranscriptChunk[] = [];
  for (const segment of segments) {
    const said = text(segment?.text);
    const start = Number(segment?.start), end = Number(segment?.end);
    if (!said || !Number.isFinite(start) || !Number.isFinite(end) || start >= seconds) continue;
    if (Number(segment?.no_speech_prob) > 0.6 && Number(segment?.avg_logprob) < -1) continue;
    const startSeconds = tenth(Math.max(0, start));
    chunks.push({ startSeconds, endSeconds: Math.max(startSeconds, tenth(Math.min(seconds, end))), text: said });
  }
  return chunks.length ? { text: chunks.map((c) => c.text).join(" "), chunks } : null;
}

/**
 * What the watch is for. A scrape opens the address's app and watches one video. A crawl opens it and watches up to `limit`
 * videos, swiping up between them. A turn watches the one video on the screen an interact turn ended on, and opens nothing.
 */
export type LocalVideoMode = { kind: "scrape" } | { kind: "crawl"; limit: number } | { kind: "turn" };

export interface LocalVideoScrapeOptions {
  spec: ScrapeSpec;
  /** A scrape when unset. */
  mode?: LocalVideoMode;
  driver: DeviceDriver;
  platform: "android" | "ios";
  sessionId: string;
  artifactDir: string;
  serial?: string;
  wdaUrl?: string;
  /** Ports, tool paths and other clip-capture settings. */
  clip?: Omit<Partial<LocalVideoClipOptions>, "platform" | "sessionId" | "artifactDir" | "driver" | "serial" | "wdaUrl">;
  /** Optional live audio-feature provider for audio-confirmed loop detection. */
  audioFeatures?: LocalAudioFeaturesProvider;
  /** Optional loop-watcher tuning. */
  loop?: { pollIntervalMs?: number; decodeFrame?: LocalFrameDecoder };
  /** Keeps each clip as `video-clips/video-NN.mp4` and writes `steps.json` in the session directory. */
  record?: boolean;
  signal?: AbortSignal;
  env?: Env;
  fetch?: typeof fetch;
}

/** A watched video, whether its clip carried the app's audio, and, when the scrape was recorded, the artifact key of its clip. */
export type LocalWatchedVideo = WatchedVideo & { hasAudio: boolean; clipKey?: string };

export type LocalVideoDocument = Omit<ScrapeDocument, "videos"> & { videos: LocalWatchedVideo[] };

/**
 * A failure's `error` reads `<code>: <detail>`. `stepsPath` is set when a recorded scrape wrote its `steps.json`. `document`
 * holds every watched video; `pages` holds one document per video, in the order they were watched.
 */
export type LocalVideoScrapeResult =
  | { status: "completed"; document: LocalVideoDocument; pages: LocalVideoDocument[]; stepsPath?: string }
  | { status: "failed"; error: string; stepsPath?: string };

/** The scrape's one video format, or why it cannot be watched locally. */
export function localVideoFormat(spec: Pick<ScrapeSpec, "formats">): ScrapeVideo | "video" {
  const video = spec.formats.find(isVideoFormat);
  if (!video) throw new ScrapeAddressError("this scrape asks for no video format");
  if (spec.formats.length > 1) throw new Error("unsupported_option: video is read alone; one scrape reads a page or watches a feed, not both");
  return video;
}

function localGuard(raw: DeviceDriver, platform: "android" | "ios", sessionId: string, appId: string): GuardedPhoneDriver {
  return createGuardedPhoneDriver(
    { deviceDriver: raw, deviceApiUrl: "", deviceId: "", platform, internalApiToken: "" },
    {
      platform,
      sessionId,
      ownAndroid: platform === "android",
      deviceShell: platform === "android",
      mechanicalRun: true,
      byokVision: false,
      byokScreen: false,
      readModeFor: () => "hybrid",
      baseReadMode: () => "tree",
      onRead: () => undefined,
      screenshotsBlocked: () => false,
      isCurrentScreenSystemUi: () => false,
      foregroundNow: async (signal) => foregroundId(await raw.foregroundApp(signal).catch(() => null)),
      askForeground: (signal) => raw.foregroundApp(signal),
      knownApp: () => appId,
      hasTaskApp: (app) => app === appId,
      maybeAcceptTaskStartApp: () => undefined,
      reopenApp: () => appId,
      sendGateActive: () => false,
      currentToolCallId: () => undefined,
      sendLike: () => null,
      refuseByokSend: async () => "",
      hostedSendGate: async () => null,
      noteDeviceAnswer: () => undefined,
    },
  );
}

async function act(guard: GuardedPhoneDriver, verb: string, params: Record<string, unknown>, sessionId: string, signal: AbortSignal): Promise<string | null> {
  const sent = await guard.guardedScreenAction({ kind: "dispatch", verb, params, sessionId, signal, sendGateSkip: "mechanical" });
  if (!sent.guarded) return sent.refused;
  const { outcome } = sent;
  if (!outcome.answered) return outcome.error;
  return outcome.reply.ok === false ? String(outcome.reply.error ?? outcome.reply.stderr ?? `${verb} failed`) : null;
}

function positiveSize(value: unknown): { width: number; height: number } | null {
  const size = record(value);
  const width = Number(size?.width), height = Number(size?.height);
  return Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0 ? { width, height } : null;
}

async function screenSize(guard: GuardedPhoneDriver, platform: "android" | "ios", sessionId: string, signal: AbortSignal): Promise<{ width: number; height: number }> {
  if (platform === "ios") {
    const details = await guard.deviceDetails(signal).catch(() => null);
    signal.throwIfAborted();
    const bounds = positiveSize(details?.device_info?.screen_bounds);
    if (bounds) return bounds;
  }
  const frame = await guard.guardedScreenRead({ kind: "stream_frame", request: { maxAgeMs: 1000 }, signal });
  signal.throwIfAborted();
  const size = positiveSize(frame.answered ? frame.reply.displaySize : undefined);
  if (size) return platform === "ios" ? { width: size.width / IOS_POINT_SCALE, height: size.height / IOS_POINT_SCALE } : size;
  if (platform === "ios") {
    const sent = await guard.guardedScreenAction({ kind: "dispatch", verb: "get_ui_state", params: {}, sessionId, signal, sendGateSkip: "mechanical" });
    const bounds = positiveSize(sent.guarded && sent.outcome.answered ? record(record(sent.outcome.reply.capture)?.device_context)?.screen_bounds : undefined);
    if (bounds) return bounds;
  }
  throw new Error(`stream_unavailable: the phone's screen size could not be read (${frame.answered ? "no size" : frame.body})`);
}

function videoMarkdown(heading: string, videos: readonly LocalWatchedVideo[], firstNumber = 1): string {
  const lines = [`# ${heading}`];
  videos.forEach((video, i) => {
    lines.push("", `## Video ${firstNumber + i}`);
    const field = (label: string, value: string | null | undefined) => {
      if (value) lines.push(`- ${label}: ${value}`);
    };
    field("Handle", video.handle);
    field("Display name", video.displayName);
    field("Caption", video.caption);
    field("Likes", video.likes);
    field("Comments", video.comments);
    field("Scenes", video.scenes.join("; "));
    field("Text on screen", video.onScreenText?.join(" / "));
    field("Sound", video.audioTitle);
    field("Transcript", video.transcript);
    field("Answer", video.answer);
    if (video.extracted) field("Extracted", JSON.stringify(video.extracted));
    if (typeof video.match === "boolean") field("Match", String(video.match));
  });
  return `${lines.join("\n")}\n`;
}

const FEED_TABS: Readonly<Record<string, string>> = { instagram: "Reels", youtube: "Shorts" };

const NO_AUDIO: Readonly<Record<"android" | "ios", string>> = {
  android: "Android screen recording captures no app audio",
  ios: "only a ReplayKit Broadcast sends the app's sound, and only while the app plays it",
};

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function listed(indexes: readonly number[]): string {
  return `${indexes.length === 1 ? "video" : "videos"} ${indexes.map((i) => i + 1).join(", ")}`;
}

/**
 * Watches videos on one local phone. A scrape and a crawl open the address's app; a turn watches the screen the phone shows.
 * Each video records until one loop completes or up to `maxSecondsPerVideo` seconds: its still frames go to the user's
 * vision model, its sound to the user's transcriber, and the frames are saved under `<artifactDir>/sessions/<session id>/video-frames/`,
 * or for a turn under `<artifactDir>/sessions/<session id>/video-turns/<turn>/video-frames/` so a later turn keeps them. A crawl swipes up to
 * the next video until it has watched `limit` of them, and a `stopWhen` match ends it before the next swipe. Every launch and
 * swipe goes through the phone's screen guards.
 */
export async function runLocalVideoScrape(options: LocalVideoScrapeOptions): Promise<LocalVideoScrapeResult> {
  const startedAt = Date.now();
  const signal = options.signal ?? new AbortController().signal;
  const env = options.env ?? process.env;
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const { spec, platform, sessionId, artifactDir } = options;
  const mode = options.mode ?? { kind: "scrape" };
  const task = mode.kind === "turn" ? "interact" : mode.kind;
  const steps = options.record ? new LocalStepRecorder({ artifactDir, sessionId, platform, task: `${task} ${spec.url}`.trim() }) : undefined;
  let seq = 0;
  const step = async <T>(tool: string, args: Record<string, unknown>, work: () => Promise<T>): Promise<T> => {
    const id = String(++seq);
    steps?.onToolStart(id, tool, args);
    try {
      const done = await work();
      steps?.onToolEnd(id, { ok: true });
      return done;
    } catch (err) {
      steps?.onToolEnd(id, { ok: false, error: errorText(err) });
      throw err;
    }
  };
  const warnings: string[] = [];
  const videos: LocalWatchedVideo[] = [];
  const own: Array<{ warnings: string[]; unverified: string[]; durationMs: number }> = [];
  let capture: LocalVideoClipCapture | undefined;
  let failure: string | undefined;
  let appId = "";
  let wantsTranscript = true;
  let transcribing = false;
  try {
    const format = localVideoFormat(spec);
    const query: Partial<ScrapeVideo> = typeof format === "string" ? {} : format;
    let address: ScrapeAddress | null = null;
    if (mode.kind !== "turn") {
      const parsed = parseAddress(spec.url, spec.app);
      if ("web" in parsed) throw new ScrapeAddressError(`"${spec.url}" is a web address; a video ${task} watches a feed app, for example app://tiktok`);
      address = parsed;
      appId = resolveAppId(address.app, platform);
    }
    const reader = videoReaderConfig(env);
    if ("problem" in reader) throw new Error(`video_reader_unconfigured: ${reader.problem}`);
    wantsTranscript = query.includeTranscript !== false;
    const transcriber = wantsTranscript ? videoTranscriberConfig(env) : null;
    if (transcriber && "problem" in transcriber) throw new Error(`video_transcriber_unconfigured: ${transcriber.problem}`);
    transcribing = transcriber !== null;
    const maxVideos = mode.kind === "crawl" ? Math.max(1, Math.round(mode.limit)) : 1;
    const seconds = Math.min(MAX_SECONDS_LIMIT, Math.max(MAX_SECONDS_MIN, spec.maxSecondsPerVideo ?? MAX_SECONDS_DEFAULT));
    if (query.references?.length) warnings.push(`references are not read by a local video ${task}`);
    if (query.includeComments) warnings.push(`top comments are not read by a local video ${task}`);
    const tab = address ? FEED_TABS[address.app.toLowerCase()] : undefined;
    if (address && address.path.length > 0) {
      warnings.push(`a local video ${task} opens ${address.app} where it was left and does not move to ${address.path.join("/")}` +
        (tab && !spec.freshLaunch ? `; open its ${tab} tab on the phone before the ${task}` : ""));
    }

    if (!address) appId = foregroundId(await options.driver.foregroundApp(signal).catch(() => null));
    const guard = localGuard(options.driver, platform, sessionId, appId);
    const sessionDir = localSessionDir(artifactDir, sessionId);
    const videoDir = mode.kind === "turn" ? join(sessionDir, "video-turns", `turn-${randomUUID()}`) : sessionDir;
    capture = new LocalVideoClipCapture({
      ...options.clip,
      platform,
      sessionId,
      artifactDir,
      serial: options.serial,
      wdaUrl: options.wdaUrl,
      driver: { streamFrame: (request: StreamFrameRequest, s?: AbortSignal): Promise<FrameOutcome> => guard.guardedScreenRead({ kind: "stream_frame", request, signal: s }) },
    });
    if (address) {
      const app = address.app;
      await step("open_app", { app: appId, freshLaunch: spec.freshLaunch === true }, async () => {
        if (spec.freshLaunch) await act(guard, "stop_app", { package: appId }, sessionId, signal);
        const refused = await act(guard, "open_app", { package: appId }, sessionId, signal);
        if (refused) throw new Error(launchRefused(app, appId, refused));
        await delay(APP_SETTLE_MS, undefined, { signal });
      });
    }
    const size = maxVideos > 1 ? await screenSize(guard, platform, sessionId, signal) : undefined;
    const method = await capture.start(signal);
    if (capture.startWarning) warnings.push(`clips are taken by ${method} because the phone's stream did not start (${capture.startWarning})`);

    for (let index = 0; index < maxVideos && !signal.aborted; index++) {
      const n = String(index + 1).padStart(2, "0");
      const startMs = Date.now() - startedAt;
      const mine: (typeof own)[number] = { warnings: [], unverified: [], durationMs: 0 };
      const note = (whole: string, page: string) => {
        warnings.push(whole);
        mine.warnings.push(page);
      };
      const loopStop = new AbortController();
      const watcherDone = new AbortController();
      const loopWatch = watchLocalVideoLoop({
        streamFrame: (request, s) => guard.guardedScreenRead({ kind: "stream_frame", request, signal: s }),
        appId: address?.app ?? appId,
        stopController: loopStop,
        signal: AbortSignal.any([signal, watcherDone.signal]),
        audioFeatures: options.audioFeatures,
        pollIntervalMs: options.loop?.pollIntervalMs,
        decodeFrame: options.loop?.decodeFrame,
      });
      let clip;
      try {
        clip = await step("video_clip", { video: index + 1, seconds }, () =>
          capture!.capture(seconds, signal, { stopSignal: loopStop.signal }),
        );
      } catch (err) {
        if (index === 0 || signal.aborted) throw err;
        warnings.push(`video ${index + 1} could not be captured, so the run stopped: ${errorText(err)}`);
        break;
      } finally {
        watcherDone.abort();
        await loopWatch.catch(() => undefined);
      }
      if (clip.warning) note(`video ${index + 1}: ${clip.warning}`, clip.warning);
      const [readSettled, heardSettled] = await Promise.allSettled([
        readClip(reader, clip.frames, query, signal, fetchImpl),
        transcriber && clip.audioFile ? transcribe(transcriber, clip.audioFile, clip.seconds, signal, fetchImpl) : Promise.resolve(null),
      ]);
      if (readSettled.status === "rejected") {
        if (index === 0) throw new Error(`video_read_failed: ${errorText(readSettled.reason)}`);
        warnings.push(`the vision model could not read video ${index + 1}, so the run stopped: ${errorText(readSettled.reason)}`);
        break;
      }
      const read = readSettled.value;
      let transcript: VideoTranscript | null = null;
      if (heardSettled.status === "fulfilled") transcript = heardSettled.value;
      else {
        mine.unverified.push("transcript");
        const why = errorText(heardSettled.reason);
        note(`video ${index + 1}'s speech could not be transcribed: ${why}`, `the speech could not be transcribed: ${why}`);
      }

      const frameDir = join(videoDir, "video-frames");
      await pinnedFileConfinement.ownerDir(frameDir, artifactDir);
      const frames = [];
      for (const [k, frame] of clip.frames.entries()) {
        const path = join(frameDir, `video-${n}-frame-${k + 1}.png`);
        await pinnedFileConfinement.writeOwnerFile(path, frame.png);
        frames.push({ timestampSeconds: frame.timestampSeconds, screenshotKey: relative(artifactDir, path) });
      }
      let clipKey: string | undefined;
      if (options.record) {
        const clipDir = join(videoDir, "video-clips");
        await pinnedFileConfinement.ownerDir(clipDir, artifactDir);
        const path = join(clipDir, `video-${n}.mp4`);
        await pinnedFileConfinement.writeOwnerFile(path, clip.mp4);
        clipKey = relative(artifactDir, path);
      }
      const { displayName, onScreenText, audioTitle, ...fields } = read;
      const entry: LocalWatchedVideo = {
        ...fields,
        ...(displayName ? { displayName } : {}),
        ...(onScreenText.length ? { onScreenText } : {}),
        ...(audioTitle ? { audioTitle } : {}),
        frames,
        ...(wantsTranscript ? { transcript: transcript?.text ?? null, ...(transcript?.chunks.length ? { transcriptChunks: transcript.chunks } : {}) } : {}),
        hasAudio: clip.hasAudio,
        startMs,
        endMs: startMs + Math.round(clip.seconds * 1000),
        ...(clipKey ? { clipKey } : {}),
      };
      for (const key of ["match", "answer", "extracted"] as const) {
        if (key in entry && entry[key] === null) mine.unverified.push(key);
      }
      mine.durationMs = Date.now() - startedAt - startMs;
      videos.push(entry);
      own.push(mine);
      if (query.stopWhen && read.match === true) break;
      if (index === maxVideos - 1 || !size) break;

      const moved = await step("swipe", { direction: "up" }, async () => {
        if (platform === "android") {
          const front = foregroundId(await options.driver.foregroundApp(signal).catch(() => null));
          if (front !== appId) throw new Error(`${front || "an app the phone did not name"} is in front, not ${appId}, so nothing was sent`);
        }
        const x = Math.round(size.width / 2);
        const refused = await act(guard, "swipe", {
          x1: x, y1: Math.round(size.height * SWIPE_FROM), x2: x, y2: Math.round(size.height * SWIPE_TO), duration_ms: SWIPE_MS,
        }, sessionId, signal);
        if (refused) throw new Error(refused);
      }).then(() => null, (err: unknown) => {
        if (signal.aborted) throw err;
        return errorText(err);
      });
      if (moved) {
        warnings.push(`the swipe to video ${index + 2} was not sent, so the run stopped: ${moved}`);
        break;
      }
      await delay(SWIPE_SETTLE_MS, undefined, { signal }).catch(() => undefined);
    }
    if (signal.aborted) warnings.push(`the ${task} was stopped after ${videos.length} video${videos.length === 1 ? "" : "s"}`);
  } catch (err) {
    failure = codedFailure(failureCodeOf(err, `${task}_failed`), errorText(err));
  } finally {
    const stopped = await capture?.close();
    if (stopped) warnings.push(stopped);
  }
  const silent = videos.flatMap((video, i) => (video.hasAudio ? [] : [i]));
  const noKey = "no transcript: set LUSOR_VIDEO_TRANSCRIBER_API_KEY or OPENAI_API_KEY to transcribe each video's speech with a " +
    "Whisper-compatible /audio/transcriptions endpoint";
  if (wantsTranscript && !transcribing && videos.length > 0) {
    warnings.push(`${noKey}${silent.length < videos.length ? "" : `; ${NO_AUDIO[platform]}`}`);
    own.forEach((mine, i) => mine.warnings.push(`${noKey}${videos[i]!.hasAudio ? "" : `; ${NO_AUDIO[platform]}`}`));
  } else if (wantsTranscript && silent.length > 0) {
    warnings.push(`no transcript for ${listed(silent)}: the clip carried no app audio; ${NO_AUDIO[platform]}`);
    for (const i of silent) own[i]!.warnings.push(`no transcript: the clip carried no app audio; ${NO_AUDIO[platform]}`);
  }
  let stepsPath: string | undefined;
  if (steps) {
    stepsPath = await steps.write({ status: failure === undefined ? "completed" : "failed", ...(failure !== undefined ? { error: failure } : {}) })
      .then(({ path }) => path, () => undefined);
  }
  const recorded = stepsPath ? { stepsPath } : {};
  if (failure !== undefined) return { status: "failed", error: failure, ...recorded };
  const heading = spec.url || appId || "Video";
  const secondsWatched = (watched: readonly LocalWatchedVideo[]) => Math.round(watched.reduce((sum, v) => sum + (v.endMs - v.startMs), 0) / 1000);
  const document = (watched: readonly LocalWatchedVideo[], firstNumber: number, warned: readonly string[], unverified: readonly string[], durationMs: number): LocalVideoDocument => ({
    markdown: videoMarkdown(heading, watched, firstNumber),
    videos: [...watched],
    ...(warned.length ? { warning: warned.join("; ") } : {}),
    metadata: {
      scrapeId: sessionId,
      url: spec.url,
      sourceURL: spec.url,
      ...(appId ? { app: appId } : {}),
      ...(options.serial ? { device: options.serial } : {}),
      ...(unverified.length ? { unverified: [...unverified] } : {}),
      screensRead: watched.length,
      reachedEnd: false,
      videosRead: watched.length,
      videoSecondsWatched: secondsWatched(watched),
      durationMs,
    },
  });
  return {
    status: "completed",
    document: document(videos, 1, warnings, own.flatMap((mine, i) => mine.unverified.map((key) => `videos[${i}].${key}`)), Date.now() - startedAt),
    pages: videos.map((video, i) => document([video], i + 1, own[i]!.warnings, own[i]!.unverified.map((key) => `videos[0].${key}`), own[i]!.durationMs)),
    ...recorded,
  };
}
