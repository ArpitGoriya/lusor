import type { JevImage } from "@lusor/local/checker";
import type { JudgeUsageSink } from "@lusor/local/judge";
import type { VideoPage } from "./crawl-pages.js";
import type { ScrapeIo, ScrapeScreen } from "./scrape.js";

/** The feeds a video scrape watches. A profile (`/@<handle>`) or a search (`/search/<query>`) of their app is read the same way. */
export const VIDEO_FEED_ADDRESSES: readonly string[] = ["app://tiktok", "app://instagram/reels", "app://youtube/shorts"];

export interface VideoProfile {
  feed: string;
  layout: readonly string[];
  notCaption: readonly RegExp[];
  captionLabels: readonly string[];
  chrome: readonly string[];
  likesBand: { left: number; top: number; bottom: number; pitch: number };
  zeroLabels: Partial<Record<RailSlot, RegExp>>;
  displayNameOnly?: boolean;
}

export const RAIL_SLOTS = ["likes", "comments", "saves", "shares"] as const;
export type RailSlot = (typeof RAIL_SLOTS)[number];

export interface VideoClip {
  mp4: Uint8Array;
  fromMs: number;
  ms: number;
  sound?: number;
}

export interface AudioFeatureFrame {
  atMs: number;
  rms: number;
  e: number[];
}

export interface AudioFeatures {
  hopMs: number;
  bands: number;
  fromMs: number;
  sampleRate: number;
  frames: AudioFeatureFrame[];
}

export interface VideoTranscriptChunk {
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface VideoTranscript {
  text: string;
  chunks: VideoTranscriptChunk[];
}

export const VIDEO_FIELDS = ["handle", "caption", "likes", "comments"] as const;
export type VideoField = (typeof VIDEO_FIELDS)[number];

export type VideoReference = { type: "text"; text: string } | { type: "image"; url: string };

export interface VideoQuery {
  prompt?: string;
  schema?: Record<string, unknown>;
  references?: readonly VideoReference[];
  stopWhen?: string;
}

export interface QueryFields {
  match?: boolean | null;
  answer?: string | null;
  extracted?: Record<string, unknown> | null;
}

export type VideoReading = Record<VideoField, string | null> & QueryFields & { displayName?: string | null; fromMs: number; toMs: number; clipMs: number; scenes: string[] };

export type VideoEntry = Record<VideoField, string | null> & QueryFields & { displayName?: string | null; scenes: string[]; unverified: VideoField[] };

export interface ClipRead {
  readings: VideoReading[];
  other: string | null;
}

export interface VideoComment {
  author: string;
  text: string;
  likes: string | null;
  isCreator: boolean;
}

export type ReaderOpts = { signal?: AbortSignal; onUsage?: JudgeUsageSink | null; logFields?: Record<string, unknown>; fetch?: typeof globalThis.fetch };

export interface VideoFrame {
  timestampSeconds: number;
  url?: string;
  screenshotKey?: string;
  scene?: string;
}

export interface WatchedVideo extends QueryFields {
  handle: string | null;
  displayName?: string | null;
  caption: string | null;
  likes: string | null;
  comments: string | null;
  scenes: string[];
  onScreenText?: string[];
  audioTitle?: string;
  frames?: VideoFrame[];
  topComments?: VideoComment[];
  transcript?: string | null;
  transcriptChunks?: VideoTranscriptChunk[];
  startMs: number;
  endMs: number;
}

export interface VideoIo extends Pick<ScrapeIo, "platform"> {
  openApp(appId: string, signal: AbortSignal): ReturnType<ScrapeIo["openApp"]>;
  stopApp?(appId: string, signal: AbortSignal): Promise<{ ok: boolean; text: string }>;
  read(signal: AbortSignal, after?: number): Promise<ScrapeScreen>;
  tap(x: number, y: number, signal: AbortSignal): ReturnType<ScrapeIo["tap"]>;
  locateBox?(screen: ScrapeScreen, target: Target, purpose: string, signal: AbortSignal): Promise<{ x: number; y: number } | null>;
  type(text: string, signal: AbortSignal): Promise<{ ok: boolean; text: string }>;
  pressKey(key: "Enter", signal: AbortSignal): Promise<{ ok: boolean; text: string }>;
  page(dir: FeedProfile["next"], from: number, signal: AbortSignal): Promise<void>;
  clip(fromMs: number, seconds: number, signal: AbortSignal): Promise<VideoClip>;
  readClip(clip: VideoClip, profile: FeedProfile, signal: AbortSignal, query?: VideoQuery): Promise<ClipRead>;
  readComments?(shot: JevImage, profile: FeedProfile, signal: AbortSignal): Promise<VideoComment[]>;
  transcribeClip?(clip: VideoClip, signal: AbortSignal): Promise<VideoTranscript | null>;
  matchTranscript?(transcript: string, stopWhen: string, signal: AbortSignal): Promise<boolean | null>;
  frameThumb(band: Band, signal: AbortSignal): Promise<Uint8Array | null>;
  frameProbe?(band: Band, playbar: PlaybarSpec | undefined, hint: PlaybarHint | undefined, signal: AbortSignal): Promise<FrameProbe | null>;
  audioFeatures?(fromMs: number, toMs: number, signal: AbortSignal, maxWaitMs?: number): Promise<AudioFeatures | null>;
  now(): number;
  sleep(ms: number, signal: AbortSignal): Promise<void>;
  alarm(atMs: number): AbortSignal;
}

/**
 * A nested video crawl's phone: the list or grid it opens items on, the gestures that leave an item, and the screen checker's
 * same-screen and box questions. None of its requests is billed as AI: the video price bills the crawl.
 */
export interface NestedVideoIo {
  platform: "android" | "ios";
  /** The single-video watcher's phone. */
  video: VideoIo;
  /** Opens the address (the app, cold with `freshLaunch`, then its path) and answers its first screen and its tab bar's tabs. */
  openParent(signal: AbortSignal): Promise<{ screen: ScrapeScreen; tabs: string[] }>;
  /** A new read of the screen: the tree with its stream frame in hybrid, the picture otherwise. */
  read(signal: AbortSignal): Promise<ScrapeScreen>;
  /** The app in front as the phone names it, never a remembered answer; "" when it names none. */
  front(signal: AbortSignal): Promise<string>;
  tap(x: number, y: number, signal: AbortSignal): Promise<{ ok: boolean; text: string }>;
  /** Android's Back key; false when the phone refused it. */
  back(signal: AbortSignal): Promise<boolean>;
  /** The iPhone's left-edge swipe; false when the phone refused it. */
  edgeBack(signal: AbortSignal): Promise<boolean>;
  /** The iPhone's pull down from a sheet's top centre; false when the phone refused it. */
  sheetDismiss(signal: AbortSignal): Promise<boolean>;
  /** The centre of the Back, Close or Minimize button in the screen's top bar, boxed by the screen checker, or null. */
  boxBack(screen: ScrapeScreen, signal: AbortSignal): Promise<{ x: number; y: number } | null>;
  /** The box of one video thumbnail or video row on the screen, boxed by the screen checker, or null. */
  boxItem(screen: ScrapeScreen, signal: AbortSignal): Promise<{ x: number; y: number; w: number; h: number } | null>;
  /** The screen checker's probability that the two frames show the same page: at the same place, or with `list` anywhere on it. */
  sameScreen(before: JevImage, after: JevImage, list: boolean, signal: AbortSignal): Promise<number>;
  /** Moves the list down about a page; false when the phone refused the move. */
  scrollDown(signal: AbortSignal): Promise<boolean>;
  /** Taps the tab bar's tab of that name; true when the page changed. */
  tapTab(name: string, signal: AbortSignal): Promise<boolean>;
  /** A small grey picture of `band` of `shot`, to tell items apart without words. */
  thumb(shot: JevImage, band: Band): Promise<Uint8Array | null>;
  /** Stores the page's frames, numbered from `firstPicture`. */
  store(page: VideoPage, firstPicture: number): Promise<VideoPage>;
  /** Stores the page as the crawl's page `index`; false when it was not stored whole. */
  write(index: number, page: VideoPage): Promise<boolean>;
  now(): string;
}

export interface Band {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type PlaybarTone = "bright" | "red";

export interface PlaybarSpec {
  band: Band;
  tone: PlaybarTone;
}

export interface PlaybarSample {
  progress: number;
  rowFrac: number;
  score: number;
  leftLevel: number;
  rightLevel: number;
  boundary?: boolean;
}

export interface PlaybarHint {
  rowFrac: number;
  leftLevel: number;
  rightLevel: number;
}

export interface FrameProbe {
  thumb: Uint8Array;
  playbar: PlaybarSample | null;
}

export interface Target {
  band: Band;
  describe: string;
  label?: RegExp;
}

export interface ProfileEntry {
  searchTrigger: Target;
  searchInput?: Target;
  queryPrefix: "@" | "";
  accountTab?: RegExp;
  videosTab?: Target;
  gridStartY: number;
  searchVideosTab?: RegExp;
  searchTile: { x: number; y: number };
}

export interface FeedProfile extends VideoProfile {
  app: string;
  tab?: string;
  enterTab?: Target & { label: RegExp };
  profileEntry?: ProfileEntry;
  name: string;
  captionBand: Band & { startBefore: number };
  chips: readonly RegExp[];
  more: RegExp;
  next: "down";
  pictureBand: Band;
  playbar?: PlaybarSpec;
  notFeed: ReadonlyArray<{ text: RegExp; what: string }>;
}
