import type { JevImage } from "@lusor/local/checker";
import type { VideoCrawlMode } from "./crawl-pages.js";
import type { ScrapeRead, ScrapeSpec } from "./scrape.js";
import {
  VIDEO_FEED_ADDRESSES, type AudioFeatures, type Band, type ClipRead, type FrameProbe, type NestedVideoIo, type PlaybarHint, type PlaybarSpec, type ReaderOpts, type VideoClip, type VideoComment, type VideoIo, type VideoProfile,
  type VideoQuery, type VideoTranscript,
} from "./video-types.js";

export type NestedVideoSpec = Pick<ScrapeSpec, "url" | "formats" | "maxSecondsPerVideo" | "captureCaptions" | "freshLaunch"> & {
  /** The address's app as the phone names it (its bundle id or package). */
  appId: string;
  crawl: VideoCrawlMode;
};

/** A nested video crawl's stored pages, its errors, the seconds of the stored pages' videos and why it stopped early. */
export interface NestedVideoRun {
  pages: number[];
  errors: Array<{ url: string; error: string; timestamp: string }>;
  videoSecondsWatched: number;
  stopped?: string;
}

/** Watches a feed app's videos and reads each clip. */
export interface VideoReader {
  runVideoScrape(
    spec: Pick<ScrapeSpec, "url" | "formats" | "app" | "maxVideos" | "maxSecondsPerVideo" | "captureCaptions" | "freshLaunch">,
    io: VideoIo,
    opts: { origin: number; deadline: number; signal?: AbortSignal; logFields?: Record<string, unknown> },
  ): Promise<ScrapeRead>;
  /** Watches the one video playing on the screen in `app` (its bundle id or package; "" when the phone named none), opening nothing. */
  watchCurrentVideo(
    spec: Pick<ScrapeSpec, "formats" | "maxSecondsPerVideo" | "captureCaptions"> & { app: string },
    io: VideoIo,
    opts: { origin: number; deadline: number; signal?: AbortSignal; logFields?: Record<string, unknown> },
  ): Promise<ScrapeRead>;
  /** Opens each video item of the list or grid the address shows, watches it, goes back and goes on, up to `crawl.limit`. */
  runNestedVideoCrawl?(
    spec: NestedVideoSpec,
    io: NestedVideoIo,
    opts: { origin: number; deadline: number; signal?: AbortSignal; logFields?: Record<string, unknown> },
  ): Promise<NestedVideoRun>;
  cutClip(deviceApiUrl: string, deviceId: string, fromMs: number, seconds: number, signal: AbortSignal): Promise<VideoClip>;
  readClip(clip: VideoClip, profile: VideoProfile, opts?: ReaderOpts & { query?: VideoQuery }): Promise<ClipRead>;
  readComments(shot: JevImage, profile: VideoProfile, opts?: ReaderOpts): Promise<VideoComment[]>;
  /** Transcribes a clip's sound, with timestamps in seconds into the clip; null when no transcriber is configured. Without it, videos carry no transcript. */
  transcribeClip?(clip: VideoClip, opts?: ReaderOpts): Promise<VideoTranscript | null>;
  /** Checks whether accumulated spoken text already satisfies a stop condition; null when unsure or unavailable. */
  matchTranscript?(transcript: string, stopWhen: string, opts?: ReaderOpts): Promise<boolean | null>;
  /** Why the reader cannot run, or null when it can. */
  configProblem(): string | null;
  pictureThumb(bytes: Uint8Array, band: Band): Promise<Uint8Array>;
  pictureProbe?(bytes: Uint8Array, band: Band, playbar?: PlaybarSpec, hint?: PlaybarHint): Promise<FrameProbe>;
  audioFeatures?(deviceApiUrl: string, deviceId: string, fromMs: number, toMs: number, signal: AbortSignal, maxWaitMs?: number): Promise<AudioFeatures | null>;
}

let reader: VideoReader | null = null;

/** With none registered, a scrape asking for the video format is refused before the run starts. */
export function registerVideoReader(next: VideoReader): void {
  reader = next;
}

export function videoReader(): VideoReader | null {
  return reader;
}

export const VIDEO_UNSUPPORTED =
  `unsupported_option: video. Reading video from ${VIDEO_FEED_ADDRESSES.join(", ")} runs only on Lusor cloud.`;
