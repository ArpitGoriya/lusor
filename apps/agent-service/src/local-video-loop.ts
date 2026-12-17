import { setTimeout as delay } from "node:timers/promises";
import { appIdFor } from "@lusor/format";
import type { FrameOutcome, StreamFrameRequest } from "@lusor/local/device-driver";
import {
  AUDIO_LAG_TOLERANCE_MS,
  AUDIO_TEMPLATE_MS,
  AudioFeatureMatcher,
  resolveLoopStop,
  type AudioCorrelationResult,
  type LoopStopSource,
} from "./video-audio-loop.js";
import { PlaybarTracker, detectPlaybar } from "./video-playbar.js";
import type { AudioFeatures, Band, PlaybarSpec } from "./video-types.js";

export const LOCAL_THUMB_W = 32;
export const LOCAL_THUMB_H = 24;
export const LOCAL_LOOP_POLL_MS = 500;

const OPENING_WINDOW_MS = AUDIO_TEMPLATE_MS;
const MIN_LOOP_MS = AUDIO_TEMPLATE_MS;
const MAX_OPENING_FRAMES = 32;
const RETURN_THRESHOLD_MIN = 6;
const RETURN_THRESHOLD_MAX = 14;
const LEAVE_THRESHOLD_MIN = 18;
const FOLLOW_SLACK = 1.5;
const AUDIO_FETCH_TIMEOUT_MS = 2_000;

export interface LocalVideoLoopProfile {
  pictureBand: Band;
  playbar?: PlaybarSpec;
}

export interface DecodedRgbaFrame {
  rgba: Uint8Array;
  width: number;
  height: number;
}

export type LocalFrameDecoder = (bytes: Uint8Array) => Promise<DecodedRgbaFrame>;

export type LocalAudioFeaturesProvider = (
  fromMs: number,
  toMs: number,
  signal: AbortSignal,
) => Promise<AudioFeatures | null>;

export type LocalLoopStopSource = "playbar" | LoopStopSource;

export type LocalVideoLoopResult =
  | {
      stopped: true;
      source: LocalLoopStopSource;
      stoppedAtMs: number;
      samples: number;
      rejectedCutbacks: number;
      audioCorr: number | null;
    }
  | {
      stopped: false;
      source: null;
      stoppedAtMs: null;
      samples: number;
      rejectedCutbacks: number;
      audioCorr: null;
    };

export interface LocalVideoLoopOptions {
  streamFrame: (request: StreamFrameRequest, signal?: AbortSignal) => Promise<FrameOutcome>;
  appId?: string;
  stopController: AbortController;
  signal: AbortSignal;
  audioFeatures?: LocalAudioFeaturesProvider;
  pollIntervalMs?: number;
  decodeFrame?: LocalFrameDecoder;
  now?: () => number;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
}

const DEFAULT_PROFILE: LocalVideoLoopProfile = {
  pictureBand: { left: 0.1, top: 0.15, right: 0.85, bottom: 0.65 },
};

const APP_LOOP_PROFILES: Readonly<Record<string, LocalVideoLoopProfile>> = {
  tiktok: {
    pictureBand: { left: 0.05, top: 0.12, right: 0.85, bottom: 0.6 },
    playbar: { band: { left: 0.02, top: 0.86, right: 0.98, bottom: 0.96 }, tone: "bright" },
  },
  instagram: {
    pictureBand: { left: 0.05, top: 0.14, right: 0.83, bottom: 0.59 },
    playbar: { band: { left: 0.01, top: 0.87, right: 0.99, bottom: 0.975 }, tone: "bright" },
  },
  youtube: {
    pictureBand: { left: 0.05, top: 0.14, right: 0.83, bottom: 0.59 },
    playbar: { band: { left: 0.01, top: 0.87, right: 0.99, bottom: 0.98 }, tone: "red" },
  },
};

function matchesApp(normalized: string, appName: string): boolean {
  if (normalized === appName) return true;
  const androidId = appIdFor(appName, "android")?.toLowerCase();
  const iosId = appIdFor(appName, "ios")?.toLowerCase();
  return normalized === androidId || normalized === iosId;
}

/** Resolves the playbar and center-cropped picture band for a known video app, or a generic thumbnail-only fallback. */
export function localVideoLoopProfile(appIdOrName: string | undefined): LocalVideoLoopProfile {
  const normalized = appIdOrName?.trim().toLowerCase();
  if (!normalized) return DEFAULT_PROFILE;
  for (const [name, profile] of Object.entries(APP_LOOP_PROFILES)) {
    if (matchesApp(normalized, name)) return profile;
  }
  return DEFAULT_PROFILE;
}

type Photon = typeof import("@silvia-odwyer/photon-node");
let photonModule: Promise<Photon> | null = null;

export async function decodeFrameRgba(bytes: Uint8Array): Promise<DecodedRgbaFrame> {
  const photon = await (photonModule ??= import("@silvia-odwyer/photon-node"));
  const img = photon.PhotonImage.new_from_byteslice(bytes);
  try {
    return {
      rgba: img.get_raw_pixels(),
      width: img.get_width(),
      height: img.get_height(),
    };
  } finally {
    img.free();
  }
}

export function extractThumbnail(rgba: Uint8Array, width: number, height: number, band: Band): Uint8Array {
  const x0 = band.left * width;
  const y0 = band.top * height;
  const cw = ((band.right - band.left) * width) / LOCAL_THUMB_W;
  const ch = ((band.bottom - band.top) * height) / LOCAL_THUMB_H;
  const cells = new Uint8Array(LOCAL_THUMB_W * LOCAL_THUMB_H);
  for (let r = 0; r < LOCAL_THUMB_H; r++) {
    const yStart = Math.max(0, Math.min(height - 1, Math.floor(y0 + r * ch)));
    const yEnd = Math.max(yStart + 1, Math.min(height, Math.floor(y0 + (r + 1) * ch)));
    for (let c = 0; c < LOCAL_THUMB_W; c++) {
      const xStart = Math.max(0, Math.min(width - 1, Math.floor(x0 + c * cw)));
      const xEnd = Math.max(xStart + 1, Math.min(width, Math.floor(x0 + (c + 1) * cw)));
      let sum = 0;
      let n = 0;
      for (let y = yStart; y < yEnd; y++) {
        for (let x = xStart; x < xEnd; x++) {
          const i = (y * width + x) * 4;
          sum += 0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!;
          n++;
        }
      }
      cells[r * LOCAL_THUMB_W + c] = n > 0 ? Math.round(sum / n) : 0;
    }
  }
  return cells;
}

export function thumbDistance(a: Uint8Array, b: Uint8Array): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return Infinity;
  let sum = 0;
  for (let i = 0; i < len; i++) sum += Math.abs(a[i]! - b[i]!);
  return sum / len;
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export type LocalLoopObservation =
  | { stop: true; source: LocalLoopStopSource; audioCorr: number | null }
  | { stop: false };

export interface LocalVideoLoopDetectorOptions {
  profile: LocalVideoLoopProfile;
  audioFeatures?: LocalAudioFeaturesProvider;
  pollIntervalMs?: number;
}

/**
 * Tracks a single watched video for one complete loop using per-app playbar detection when available,
 * falling back to 32x24 opening-frame return combined with optional live audio-feature correlation.
 */
export class LocalVideoLoopDetector {
  private readonly profile: LocalVideoLoopProfile;
  private readonly playbar: PlaybarTracker | null;
  private readonly audioMatcher = new AudioFeatureMatcher();
  private readonly audioFeatures?: LocalAudioFeaturesProvider;
  private readonly followSlipMs: number;
  private openedAtMs: number | null = null;
  private readonly opening: Array<{ thumb: Uint8Array; atMs: number }> = [];
  private openingClosed = false;
  private openingAudioRequested = false;
  private returnThr = RETURN_THRESHOLD_MIN;
  private leaveThr = LEAVE_THRESHOLD_MIN;
  private departed = false;
  private pendingReturnStartMs: number | null = null;
  private lastRejectedReturnMs: number | null = null;
  samples = 0;
  rejectedCutbacks = 0;

  constructor(options: LocalVideoLoopDetectorOptions) {
    this.profile = options.profile;
    this.playbar = options.profile.playbar ? new PlaybarTracker() : null;
    this.audioFeatures = options.audioFeatures;
    const interval = options.pollIntervalMs ?? LOCAL_LOOP_POLL_MS;
    this.followSlipMs = Math.max(500, Math.round(interval * 1.5));
  }

  private computeThresholds(): void {
    const steps: number[] = [];
    for (let i = 1; i < this.opening.length; i++) {
      steps.push(thumbDistance(this.opening[i]!.thumb, this.opening[i - 1]!.thumb));
    }
    const base = median(steps) * 0.35;
    this.returnThr = Math.min(RETURN_THRESHOLD_MAX, Math.max(RETURN_THRESHOLD_MIN, base));
    this.leaveThr = Math.max(LEAVE_THRESHOLD_MIN, this.returnThr * 2);
  }

  private async fetchAudio(fromMs: number, toMs: number, signal: AbortSignal): Promise<AudioFeatures | null> {
    if (!this.audioFeatures || signal.aborted) return null;
    try {
      const bounded = AbortSignal.any([signal, AbortSignal.timeout(AUDIO_FETCH_TIMEOUT_MS)]);
      return await this.audioFeatures(fromMs, toMs, bounded);
    } catch {
      return null;
    }
  }

  private async confirmVisualReturn(returnStartMs: number, signal: AbortSignal): Promise<LocalLoopObservation> {
    if (this.playbar?.isActive() || signal.aborted) return { stop: false };
    let audioCheck: AudioCorrelationResult | null = null;
    if (this.audioFeatures && this.audioMatcher.hasOpeningAudio()) {
      const cand = await this.fetchAudio(
        returnStartMs - AUDIO_LAG_TOLERANCE_MS,
        returnStartMs + AUDIO_TEMPLATE_MS + AUDIO_LAG_TOLERANCE_MS,
        signal,
      );
      if (this.playbar?.isActive() || signal.aborted) return { stop: false };
      audioCheck = this.audioMatcher.correlate(returnStartMs, cand);
    }
    const decision = resolveLoopStop({
      playbarActive: this.playbar?.isActive() ?? false,
      visualReturned: true,
      hasOpeningAudio: this.audioMatcher.hasOpeningAudio(),
      audioCheck,
    });
    if (decision.stop) {
      return { stop: true, source: decision.source, audioCorr: decision.audioCorr };
    }
    if (decision.rejectedCutback) {
      this.rejectedCutbacks++;
      this.lastRejectedReturnMs = returnStartMs;
    }
    return { stop: false };
  }

  async observe(frame: DecodedRgbaFrame, atMs: number, signal: AbortSignal): Promise<LocalLoopObservation> {
    if (signal.aborted) return { stop: false };
    this.samples++;

    if (this.playbar && this.profile.playbar) {
      const sample = detectPlaybar(frame.rgba, frame.width, frame.height, this.profile.playbar, this.playbar.hint());
      const update = this.playbar.update(atMs, sample);
      if (update.looped) {
        return { stop: true, source: "playbar", audioCorr: null };
      }
    }

    const thumb = extractThumbnail(frame.rgba, frame.width, frame.height, this.profile.pictureBand);
    if (this.openedAtMs === null) {
      this.openedAtMs = atMs;
      this.opening.push({ thumb, atMs: 0 });
      return { stop: false };
    }

    const elapsedMs = atMs - this.openedAtMs;
    if (!this.openingClosed) {
      if (elapsedMs <= OPENING_WINDOW_MS && this.opening.length < MAX_OPENING_FRAMES) {
        this.opening.push({ thumb, atMs: Math.max(0, elapsedMs) });
        if (elapsedMs < OPENING_WINDOW_MS) return { stop: false };
      }
      this.openingClosed = true;
      this.computeThresholds();
      if (this.audioFeatures && !this.openingAudioRequested) {
        this.openingAudioRequested = true;
        const feats = await this.fetchAudio(this.openedAtMs, this.openedAtMs + AUDIO_TEMPLATE_MS, signal);
        if (feats && !signal.aborted) {
          this.audioMatcher.setOpening(this.openedAtMs, feats);
        }
      }
      if (elapsedMs <= OPENING_WINDOW_MS) return { stop: false };
    }

    const dists = this.opening.map((o) => thumbDistance(thumb, o.thumb));
    const minDist = Math.min(...dists);
    if (!this.departed) {
      if (minDist >= this.leaveThr) this.departed = true;
      return { stop: false };
    }

    if (this.playbar?.isActive()) {
      this.pendingReturnStartMs = null;
      return { stop: false };
    }

    if (this.pendingReturnStartMs !== null) {
      const returnStartMs = this.pendingReturnStartMs;
      const expectedAtMs = atMs - returnStartMs;
      const followed = this.opening.some(
        (o, idx) => Math.abs(o.atMs - expectedAtMs) <= this.followSlipMs && dists[idx]! <= this.returnThr * FOLLOW_SLACK,
      );
      this.pendingReturnStartMs = null;
      if (followed) {
        return this.confirmVisualReturn(returnStartMs, signal);
      }
    }

    const earlyLimit = Math.max(0, OPENING_WINDOW_MS - 500);
    let bestIndex = -1;
    let bestDist = Infinity;
    for (let i = 0; i < this.opening.length; i++) {
      if (this.opening.length > 1 && this.opening[i]!.atMs > earlyLimit) continue;
      if (dists[i]! < bestDist) {
        bestDist = dists[i]!;
        bestIndex = i;
      }
    }
    if (bestIndex < 0) {
      bestIndex = 0;
      bestDist = dists[0] ?? Infinity;
    }

    if (bestDist <= this.returnThr) {
      const returnStartMs = atMs - this.opening[bestIndex]!.atMs;
      const recentlyRejected =
        this.lastRejectedReturnMs !== null && Math.abs(returnStartMs - this.lastRejectedReturnMs) < AUDIO_TEMPLATE_MS;
      if (!recentlyRejected && returnStartMs - this.openedAtMs >= MIN_LOOP_MS) {
        if (this.opening.length === 1 || bestIndex === this.opening.length - 1) {
          return this.confirmVisualReturn(returnStartMs, signal);
        }
        this.pendingReturnStartMs = returnStartMs;
      }
    }

    return { stop: false };
  }
}

/**
 * Polls `streamFrame` in parallel with a local clip capture and aborts `stopController` as soon as
 * one complete video loop is detected. Errors from frame polling or decoding are ignored so the
 * capture always falls back cleanly to its `maxSecondsPerVideo` ceiling.
 */
export async function watchLocalVideoLoop(options: LocalVideoLoopOptions): Promise<LocalVideoLoopResult> {
  const { stopController, signal } = options;
  const pollIntervalMs = Math.max(0, options.pollIntervalMs ?? LOCAL_LOOP_POLL_MS);
  const decodeFrame = options.decodeFrame ?? decodeFrameRgba;
  const now = options.now ?? Date.now;
  const sleep =
    options.sleep ??
    (async (ms: number, s: AbortSignal) => {
      await delay(ms, undefined, { signal: s });
    });
  const profile = localVideoLoopProfile(options.appId);
  const detector = new LocalVideoLoopDetector({
    profile,
    audioFeatures: options.audioFeatures,
    pollIntervalMs,
  });

  let lastAtMs = -Infinity;
  while (!signal.aborted && !stopController.signal.aborted) {
    const began = now();
    try {
      const outcome = await options.streamFrame({ maxAgeMs: Math.max(250, pollIntervalMs) }, signal);
      if (signal.aborted || stopController.signal.aborted) break;
      if (outcome.answered && outcome.reply.data.length > 0) {
        const hasTakenAt = outcome.reply.takenAtMs !== undefined && Number.isFinite(outcome.reply.takenAtMs);
        const rawAt = hasTakenAt ? outcome.reply.takenAtMs! : now();
        if (!hasTakenAt || rawAt > lastAtMs) {
          const atMs = Number.isFinite(lastAtMs) ? Math.max(lastAtMs, rawAt) : rawAt;
          lastAtMs = atMs;
          const decoded = await decodeFrame(outcome.reply.data);
          if (signal.aborted || stopController.signal.aborted) break;
          const obs = await detector.observe(decoded, atMs, signal);
          if (obs.stop) {
            stopController.abort();
            return {
              stopped: true,
              source: obs.source,
              stoppedAtMs: atMs,
              samples: detector.samples,
              rejectedCutbacks: detector.rejectedCutbacks,
              audioCorr: obs.audioCorr,
            };
          }
        }
      }
    } catch {
      void 0;
    }
    if (signal.aborted || stopController.signal.aborted) break;
    const wait = pollIntervalMs - (now() - began);
    if (wait > 0) {
      await sleep(wait, signal).catch(() => undefined);
    }
  }

  return {
    stopped: false,
    source: null,
    stoppedAtMs: null,
    samples: detector.samples,
    rejectedCutbacks: detector.rejectedCutbacks,
    audioCorr: null,
  };
}
