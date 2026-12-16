import type { AudioFeatureFrame, AudioFeatures } from "./video-types.js";

export const AUDIO_MATCH_THRESHOLD = 0.58;
export const AUDIO_SILENCE_RMS = 0.008;
export const AUDIO_MIN_ACTIVE_FRAMES = 8;
export const AUDIO_MIN_TEMPLATE_FRAMES = 18;
export const AUDIO_TEMPLATE_MS = 1_500;
export const AUDIO_LAG_TOLERANCE_MS = 400;
export const AUDIO_EXTENDED_MIN_LAG_MS = -1_000;
export const AUDIO_EXTENDED_MAX_LAG_MS = 2_000;

export interface AudioCorrelateOptions {
  minLagMs?: number;
  maxLagMs?: number;
}

export type AudioLoopVerdict =
  | { verdict: "match"; bestCorr: number; bestLagMs: number; overlapFrames: number }
  | { verdict: "reject"; bestCorr: number; bestLagMs: number; overlapFrames: number }
  | { verdict: "unavailable"; bestCorr: null; bestLagMs: null; overlapFrames: 0 };

export type AudioCorrelationResult = AudioLoopVerdict;

export type LoopStopFallbackSource = "visual" | "short";
export type LoopStopSource = "visual_audio" | LoopStopFallbackSource;

export interface LoopStopInput {
  playbarActive: boolean;
  visualReturned: boolean;
  hasOpeningAudio: boolean;
  audioCheck: AudioCorrelationResult | null;
  fallbackSource?: LoopStopFallbackSource;
}

export type LoopStopDecision =
  | { stop: true; source: "visual_audio"; rejectedCutback: false; audioCorr: number }
  | { stop: true; source: LoopStopFallbackSource; rejectedCutback: false; audioCorr: null }
  | { stop: false; source: null; rejectedCutback: true; audioCorr: number }
  | { stop: false; source: null; rejectedCutback: false; audioCorr: null };

export function resolveLoopStop(input: LoopStopInput): LoopStopDecision {
  if (input.playbarActive || !input.visualReturned) {
    return { stop: false, source: null, rejectedCutback: false, audioCorr: null };
  }
  const fallback: LoopStopFallbackSource = input.fallbackSource ?? "visual";
  if (input.hasOpeningAudio && input.audioCheck) {
    switch (input.audioCheck.verdict) {
      case "match":
        return {
          stop: true,
          source: "visual_audio",
          rejectedCutback: false,
          audioCorr: input.audioCheck.bestCorr,
        };
      case "reject":
        return {
          stop: false,
          source: null,
          rejectedCutback: true,
          audioCorr: input.audioCheck.bestCorr,
        };
      case "unavailable":
        return {
          stop: true,
          source: fallback,
          rejectedCutback: false,
          audioCorr: null,
        };
      default: {
        const _exhaustive: never = input.audioCheck;
        return _exhaustive;
      }
    }
  }
  return { stop: true, source: fallback, rejectedCutback: false, audioCorr: null };
}

const UNAVAILABLE: AudioLoopVerdict = {
  verdict: "unavailable",
  bestCorr: null,
  bestLagMs: null,
  overlapFrames: 0,
};

interface TemplateFrame {
  relMs: number;
  rms: number;
  e: readonly number[];
}

function validFrame(frame: AudioFeatureFrame, bands: number): boolean {
  if (!Number.isFinite(frame.atMs) || !Number.isFinite(frame.rms) || frame.rms < 0) return false;
  if (!Array.isArray(frame.e) || frame.e.length !== bands) return false;
  for (let b = 0; b < bands; b++) {
    if (!Number.isFinite(frame.e[b])) return false;
  }
  return true;
}

export class AudioFeatureMatcher {
  private template: TemplateFrame[] = [];
  private openedAtMs = Number.NaN;
  private hopMs = 0;
  private bands = 0;
  private openingActiveFrames = 0;

  setOpening(openedAtMs: number, features: AudioFeatures | null): void {
    this.template = [];
    this.openedAtMs = Number.NaN;
    this.hopMs = 0;
    this.bands = 0;
    this.openingActiveFrames = 0;

    if (!features || !Number.isFinite(openedAtMs)) return;
    if (!Number.isFinite(features.hopMs) || features.hopMs <= 0) return;
    if (!Number.isInteger(features.bands) || features.bands <= 0) return;
    if (!Array.isArray(features.frames) || features.frames.length === 0) return;

    const frames: TemplateFrame[] = [];
    let active = 0;
    for (const f of features.frames) {
      if (!validFrame(f, features.bands)) continue;
      frames.push({ relMs: f.atMs - openedAtMs, rms: f.rms, e: f.e });
      if (f.rms >= AUDIO_SILENCE_RMS) active++;
    }
    frames.sort((a, b) => a.relMs - b.relMs);

    this.template = frames;
    this.openedAtMs = openedAtMs;
    this.hopMs = features.hopMs;
    this.bands = features.bands;
    this.openingActiveFrames = active;
  }

  hasOpeningAudio(): boolean {
    return (
      this.template.length >= AUDIO_MIN_TEMPLATE_FRAMES &&
      this.openingActiveFrames >= AUDIO_MIN_ACTIVE_FRAMES
    );
  }

  correlate(
    returnStartMs: number,
    candidate: AudioFeatures | null,
    opts?: AudioCorrelateOptions,
  ): AudioLoopVerdict {
    if (
      !this.hasOpeningAudio() ||
      !candidate ||
      !Number.isFinite(returnStartMs) ||
      !Number.isFinite(this.openedAtMs)
    ) {
      return UNAVAILABLE;
    }
    const minLagMs = opts?.minLagMs ?? -AUDIO_LAG_TOLERANCE_MS;
    const maxLagMs = opts?.maxLagMs ?? AUDIO_LAG_TOLERANCE_MS;
    if (!Number.isFinite(minLagMs) || !Number.isFinite(maxLagMs) || minLagMs > maxLagMs) {
      return UNAVAILABLE;
    }
    if (
      !Number.isFinite(candidate.hopMs) ||
      candidate.hopMs <= 0 ||
      candidate.bands !== this.bands ||
      !Array.isArray(candidate.frames)
    ) {
      return UNAVAILABLE;
    }

    const candFrames: AudioFeatureFrame[] = [];
    for (const f of candidate.frames) {
      if (validFrame(f, this.bands)) candFrames.push(f);
    }
    if (candFrames.length < AUDIO_MIN_TEMPLATE_FRAMES) {
      return UNAVAILABLE;
    }
    candFrames.sort((a, b) => a.atMs - b.atMs);

    const stepMs = this.hopMs;
    const maxGap = stepMs / 2;
    const bands = this.bands;
    const minOverlap = Math.max(AUDIO_MIN_TEMPLATE_FRAMES, Math.floor(this.template.length * 0.7));
    const minCandidateStartMs = this.openedAtMs + AUDIO_TEMPLATE_MS;
    const meanT = new Float64Array(bands);
    const meanC = new Float64Array(bands);

    let best: { corr: number; lagMs: number; overlapFrames: number } | null = null;

    for (let lagMs = minLagMs; lagMs <= maxLagMs; lagMs += stepMs) {
      if (returnStartMs + lagMs < minCandidateStartMs) {
        continue;
      }
      const pairs: Array<{ t: TemplateFrame; c: AudioFeatureFrame }> = [];
      let ci = 0;
      let lastUsed = -1;
      let templateActive = 0;
      let candActive = 0;

      for (const tf of this.template) {
        const targetMs = returnStartMs + tf.relMs + lagMs;
        if (ci <= lastUsed) ci = lastUsed + 1;
        while (ci + 1 < candFrames.length && candFrames[ci + 1]!.atMs <= targetMs) {
          ci++;
        }
        if (ci >= candFrames.length) break;

        let pick = ci;
        let dist = Math.abs(candFrames[pick]!.atMs - targetMs);
        if (ci + 1 < candFrames.length) {
          const nextDist = Math.abs(candFrames[ci + 1]!.atMs - targetMs);
          if (nextDist < dist) {
            pick = ci + 1;
            dist = nextDist;
          }
        }
        if (dist <= maxGap) {
          const cf = candFrames[pick]!;
          pairs.push({ t: tf, c: cf });
          if (tf.rms >= AUDIO_SILENCE_RMS) templateActive++;
          if (cf.rms >= AUDIO_SILENCE_RMS) candActive++;
          lastUsed = pick;
          ci = pick + 1;
        }
      }

      if (pairs.length < minOverlap || templateActive < AUDIO_MIN_ACTIVE_FRAMES) {
        continue;
      }

      let corr = 0;
      if (candActive >= AUDIO_MIN_ACTIVE_FRAMES) {
        meanT.fill(0);
        meanC.fill(0);
        const n = pairs.length;
        for (const { t, c } of pairs) {
          for (let b = 0; b < bands; b++) {
            meanT[b]! += t.e[b]!;
            meanC[b]! += c.e[b]!;
          }
        }
        for (let b = 0; b < bands; b++) {
          meanT[b]! /= n;
          meanC[b]! /= n;
        }
        let dot = 0;
        let normT = 0;
        let normC = 0;
        for (const { t, c } of pairs) {
          for (let b = 0; b < bands; b++) {
            const dt = t.e[b]! - meanT[b]!;
            const dc = c.e[b]! - meanC[b]!;
            dot += dt * dc;
            normT += dt * dt;
            normC += dc * dc;
          }
        }
        const denom = Math.sqrt(normT * normC);
        if (denom > 1e-12) {
          const raw = dot / denom;
          corr = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
        }
      }

      if (
        best === null ||
        corr > best.corr ||
        (corr === best.corr && Math.abs(lagMs) < Math.abs(best.lagMs))
      ) {
        best = { corr, lagMs, overlapFrames: pairs.length };
      }
    }

    if (best === null) {
      return UNAVAILABLE;
    }

    if (best.corr >= AUDIO_MATCH_THRESHOLD) {
      return {
        verdict: "match",
        bestCorr: best.corr,
        bestLagMs: best.lagMs,
        overlapFrames: best.overlapFrames,
      };
    }

    return {
      verdict: "reject",
      bestCorr: best.corr,
      bestLagMs: best.lagMs,
      overlapFrames: best.overlapFrames,
    };
  }
}
