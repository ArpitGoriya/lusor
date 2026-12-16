import type { PlaybarHint, PlaybarSample, PlaybarSpec, PlaybarTone } from "./video-types.js";

const BINS = 100;
const CONTIGUITY_MIN = 0.75;
const BOUNDARY_MIN_RIGHT = 0.05;
const BOUNDARY_MARGIN = 0.08;
const BG_DENOM_MIN = 40;
const ROW_CLUSTER_TOL = 0.008;
const LOCK_ROW_TOL = 0.015;
const LOCK_MIN_SAMPLES = 3;
const LOCK_MIN_SPAN_MS = 500;
const LOCK_MIN_ADVANCE = 0.015;
const LOCK_MIN_STRICT_STEPS = 2;
const LOCK_MAX_DROP = 0.02;
const RATE_MIN = 1 / 900;
const RATE_MAX = 1 / 3;
const START_NEAR_ZERO = 0.25;
const WRAP_MIN_PEAK_FROM_START = 0.70;
const WRAP_MIN_PEAK_MID_BASE = 0.75;
const WRAP_MIN_PEAK_MID_MARGIN = 0.05;
const WRAP_MIN_PEAK_CAP = 0.98;
const WRAP_MAX_CURRENT = 0.25;
const WRAP_MIN_DROP = 0.45;
const WRAP_CONFIRM_SAMPLES = 2;
const WRAP_BOUNDARY_MIN_PEAK = 0.90;
const RETURN_TOLERANCE = 0.03;
const RETURN_CONFIRM_SAMPLES = 2;
const SPIKE_STEP_MIN = 0.12;
const SPIKE_RATE_MULT = 1.5;
const SPIKE_CONFIRM_TOL = 0.03;
const MINOR_JITTER_DROP = 0.05;
const FADE_MISS_COUNT = 4;
const FADE_MISS_MS = 3_000;
const MAX_CLUSTER_SAMPLES = 48;

export interface PlaybarUpdate {
  locked: boolean;
  active: boolean;
  moved: boolean;
  looped: boolean;
  progress: number | null;
}

export interface PlaybarSnapshot {
  locked: boolean;
  active: boolean;
  row: number | null;
  samples: number;
  first: number | null;
  max: number | null;
  last: number | null;
  wraps: number;
  looped: boolean;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function toneThreshold(tone: PlaybarTone): { minPlayed: number; minStep: number } {
  switch (tone) {
    case "bright":
      return { minPlayed: 0.28, minStep: 0.16 };
    case "red":
      return { minPlayed: 0.30, minStep: 0.20 };
    default: {
      const _exhaustive: never = tone;
      return _exhaustive;
    }
  }
}

function pixelChannel(rgba: Uint8Array, idx: number, tone: PlaybarTone): number {
  const r = rgba[idx]!;
  const g = rgba[idx + 1]!;
  const b = rgba[idx + 2]!;
  switch (tone) {
    case "bright":
      return 0.299 * r + 0.587 * g + 0.114 * b;
    case "red":
      return Math.max(0, r - Math.max(g, b));
    default: {
      const _exhaustive: never = tone;
      return _exhaustive;
    }
  }
}

function sampleRowProfile(
  rgba: Uint8Array,
  width: number,
  y: number,
  dy: number,
  xs: Int32Array,
  tone: PlaybarTone,
  out: Float64Array,
): number {
  const row0 = y * width;
  const row1 = (y + 1) * width;
  const rowAbove = (y - dy) * width;
  const rowBelow = (y + dy + 1) * width;
  let total = 0;
  for (let b = 0; b < BINS; b++) {
    const x = xs[b]!;
    const v0 = pixelChannel(rgba, (row0 + x) * 4, tone);
    const v1 = pixelChannel(rgba, (row1 + x) * 4, tone);
    const vAbove = pixelChannel(rgba, (rowAbove + x) * 4, tone);
    const vBelow = pixelChannel(rgba, (rowBelow + x) * 4, tone);
    const rowVal = 0.5 * (v0 + v1);
    const bg = Math.max(vAbove, vBelow);
    const alpha = clamp01((rowVal - bg) / Math.max(BG_DENOM_MIN, 255 - bg));
    out[b] = alpha;
    total += alpha;
  }
  return total;
}

function fitInteriorSplit(
  profile: Float64Array,
  total: number,
  y: number,
  height: number,
  minPlayed: number,
  minStep: number,
): PlaybarSample | null {
  let best: PlaybarSample | null = null;
  let prefixSum = 0;
  for (let k = 1; k < BINS; k++) {
    prefixSum += profile[k - 1]!;
    const mL = prefixSum / k;
    if (mL < minPlayed) continue;
    const mR = (total - prefixSum) / (BINS - k);
    const step = mL - mR;
    if (step < minStep) continue;
    const mid = 0.5 * (mL + mR);
    if (k >= 2 && profile[0]! < mid && profile[1]! < mid) continue;
    let leftOk = 0;
    for (let i = 0; i < k; i++) {
      if (profile[i]! >= mid) leftOk++;
    }
    if (leftOk < CONTIGUITY_MIN * k) continue;
    let rightOk = 0;
    for (let i = k; i < BINS; i++) {
      if (profile[i]! < mid) rightOk++;
    }
    if (rightOk < CONTIGUITY_MIN * (BINS - k)) continue;
    const score = step * Math.sqrt(Math.min(k, BINS - k) / BINS);
    if (!best || score > best.score) {
      best = {
        progress: k / BINS,
        rowFrac: (y + 0.5) / height,
        score,
        leftLevel: mL,
        rightLevel: mR,
      };
    }
  }
  return best;
}

export function detectPlaybar(
  rgba: Uint8Array,
  width: number,
  height: number,
  spec: PlaybarSpec,
  hint?: PlaybarHint,
): PlaybarSample | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) return null;
  if (rgba.length < width * height * 4) return null;

  const left = clamp01(spec.band.left);
  const right = clamp01(spec.band.right);
  const top = clamp01(spec.band.top);
  const bottom = clamp01(spec.band.bottom);
  if (right <= left || bottom <= top) return null;

  const dy = Math.max(4, Math.round(height * 0.003));
  const minValidY = dy;
  const maxValidY = height - 2 - dy;
  if (maxValidY < minValidY) return null;

  const x0 = left * width;
  const span = (right - left) * width;
  if (span < 2) return null;

  const xs = new Int32Array(BINS);
  for (let b = 0; b < BINS; b++) {
    xs[b] = Math.min(width - 1, Math.max(0, Math.floor(x0 + ((b + 0.5) * span) / BINS)));
  }

  const { minPlayed, minStep } = toneThreshold(spec.tone);
  const profile = new Float64Array(BINS);

  const bandStartY = Math.max(minValidY, Math.floor(top * height));
  const bandEndY = Math.min(maxValidY, Math.floor(bottom * height));
  if (bandEndY < bandStartY) return null;

  if (hint) {
    const centerY = Math.round(hint.rowFrac * height - 0.5);
    const halfWin = Math.max(4, Math.round(height * 0.006));
    const winStartY = Math.max(minValidY, centerY - halfWin);
    const winEndY = Math.min(maxValidY, centerY + halfWin);
    if (winEndY < winStartY) return null;

    let best: PlaybarSample | null = null;
    for (let y = winStartY; y <= winEndY; y++) {
      const total = sampleRowProfile(rgba, width, y, dy, xs, spec.tone, profile);
      const hit = fitInteriorSplit(profile, total, y, height, minPlayed, minStep);
      if (hit && (!best || hit.score > best.score)) best = hit;
    }
    if (best) return best;

    const midHint = (hint.leftLevel + hint.rightLevel) * 0.5;
    const bStartY = Math.max(minValidY, centerY - 2);
    const bEndY = Math.min(maxValidY, centerY + 2);
    let bestFull: PlaybarSample | null = null;
    let bestZero: PlaybarSample | null = null;

    for (let y = bStartY; y <= bEndY; y++) {
      const total = sampleRowProfile(rgba, width, y, dy, xs, spec.tone, profile);
      const meanAll = total / BINS;
      let above = 0;
      for (let b = 0; b < BINS; b++) {
        if (profile[b]! >= midHint) above++;
      }
      if (above >= CONTIGUITY_MIN * BINS && meanAll >= midHint) {
        if (!bestFull || meanAll > bestFull.leftLevel) {
          bestFull = {
            progress: 1,
            rowFrac: (y + 0.5) / height,
            score: Math.max(0, meanAll - hint.rightLevel),
            leftLevel: meanAll,
            rightLevel: hint.rightLevel,
            boundary: true,
          };
        }
      } else if (
        hint.rightLevel >= BOUNDARY_MIN_RIGHT &&
        meanAll >= Math.max(BOUNDARY_MIN_RIGHT, hint.rightLevel - BOUNDARY_MARGIN) &&
        meanAll <= midHint - BOUNDARY_MARGIN &&
        BINS - above >= CONTIGUITY_MIN * BINS
      ) {
        if (!bestZero || meanAll > bestZero.rightLevel) {
          bestZero = {
            progress: 0,
            rowFrac: (y + 0.5) / height,
            score: Math.max(0, hint.leftLevel - meanAll),
            leftLevel: hint.leftLevel,
            rightLevel: meanAll,
            boundary: true,
          };
        }
      }
    }
    return bestFull ?? bestZero;
  }

  let best: PlaybarSample | null = null;
  for (let y = bandStartY; y <= bandEndY; y += 2) {
    const total = sampleRowProfile(rgba, width, y, dy, xs, spec.tone, profile);
    const hit = fitInteriorSplit(profile, total, y, height, minPlayed, minStep);
    if (hit && (!best || hit.score > best.score)) best = hit;
  }
  return best;
}

interface CandidateObs {
  atMs: number;
  progress: number;
  rowFrac: number;
  leftLevel: number;
  rightLevel: number;
}

interface RowCluster {
  rowFrac: number;
  samples: CandidateObs[];
}

function round3(v: number | null): number | null {
  return v === null ? null : Math.round(v * 1000) / 1000;
}

function validMonotonicSuffix(samples: readonly CandidateObs[]): readonly CandidateObs[] | null {
  if (samples.length < LOCK_MIN_SAMPLES) return null;
  for (let start = 0; start <= samples.length - LOCK_MIN_SAMPLES; start++) {
    const first = samples[start]!;
    const last = samples[samples.length - 1]!;
    const spanMs = last.atMs - first.atMs;
    if (spanMs < LOCK_MIN_SPAN_MS) continue;
    const dp = last.progress - first.progress;
    if (dp < LOCK_MIN_ADVANCE) continue;
    const rate = dp / (spanMs / 1000);
    if (rate < RATE_MIN || rate > RATE_MAX) continue;

    let hi = first.progress;
    let strictAdvances = 0;
    let ok = true;
    for (let i = start + 1; i < samples.length; i++) {
      const prev = samples[i - 1]!;
      const cur = samples[i]!;
      if (cur.atMs < prev.atMs || cur.progress < hi - LOCK_MAX_DROP) {
        ok = false;
        break;
      }
      const stepDtSec = Math.max(0.05, (cur.atMs - prev.atMs) / 1000);
      const maxStep = Math.max(0.15, (stepDtSec / 3) * SPIKE_RATE_MULT);
      if (cur.progress - prev.progress > maxStep) {
        ok = false;
        break;
      }
      if (cur.progress > hi) {
        hi = cur.progress;
        strictAdvances++;
      }
    }
    if (ok && strictAdvances >= LOCK_MIN_STRICT_STEPS) {
      return samples.slice(start);
    }
  }
  return null;
}

export class PlaybarTracker {
  private clusters: RowCluster[] = [];
  private locked = false;
  private active = false;
  private looped = false;
  private wrapped = false;
  private wraps = 0;
  private sampleCount = 0;
  private rowFrac = 0;
  private lockedRowFrac = 0;
  private leftLevel = 0;
  private rightLevel = 0;
  private firstProgress: number | null = null;
  private confirmedProgress = 0;
  private cycleMaxProgress = 0;
  private peakProgress: number | null = null;
  private lastProgress: number | null = null;
  private lastGoodAtMs = 0;
  private lastConfirmedAtMs = 0;
  private missStreak = 0;
  private wrapStreak = 0;
  private wrapHasInterior = false;
  private wrapZeroBoundaryStreak = 0;
  private postWrapReturnStreak = 0;
  private pendingSpike: { progress: number; atMs: number } | null = null;

  isActive(): boolean {
    return this.active;
  }

  hint(): PlaybarHint | undefined {
    if (!this.locked) return undefined;
    return {
      rowFrac: this.rowFrac,
      leftLevel: this.leftLevel,
      rightLevel: this.rightLevel,
    };
  }

  update(atMs: number, sample: PlaybarSample | null): PlaybarUpdate {
    if (!this.locked) {
      if (!sample || sample.boundary) {
        return { locked: false, active: false, moved: false, looped: false, progress: null };
      }
      this.sampleCount++;
      this.lastProgress = sample.progress;
      const obs: CandidateObs = {
        atMs,
        progress: sample.progress,
        rowFrac: sample.rowFrac,
        leftLevel: sample.leftLevel,
        rightLevel: sample.rightLevel,
      };
      let cluster: RowCluster | undefined;
      let bestDist = Infinity;
      for (const c of this.clusters) {
        const dist = Math.abs(sample.rowFrac - c.rowFrac);
        if (dist <= ROW_CLUSTER_TOL && dist < bestDist) {
          cluster = c;
          bestDist = dist;
        }
      }
      if (!cluster) {
        cluster = { rowFrac: sample.rowFrac, samples: [obs] };
        this.clusters.push(cluster);
      } else {
        const prevMax = cluster.samples.reduce((m, s) => Math.max(m, s.progress), 0);
        if (sample.progress < prevMax - LOCK_MAX_DROP) {
          cluster.samples = [obs];
          cluster.rowFrac = sample.rowFrac;
        } else {
          cluster.samples.push(obs);
          if (cluster.samples.length > MAX_CLUSTER_SAMPLES) {
            cluster.samples.shift();
          }
          cluster.rowFrac = cluster.samples.reduce((sum, s) => sum + s.rowFrac, 0) / cluster.samples.length;
        }
      }

      const run = validMonotonicSuffix(cluster.samples);
      if (run) {
        const first = run[0]!;
        const last = run[run.length - 1]!;
        const avgRow = run.reduce((sum, s) => sum + s.rowFrac, 0) / run.length;
        this.locked = true;
        this.active = true;
        this.rowFrac = avgRow;
        this.lockedRowFrac = avgRow;
        this.leftLevel = run.reduce((sum, s) => sum + s.leftLevel, 0) / run.length;
        this.rightLevel = run.reduce((sum, s) => sum + s.rightLevel, 0) / run.length;
        this.firstProgress = first.progress;
        this.confirmedProgress = last.progress;
        this.cycleMaxProgress = run.reduce((m, s) => Math.max(m, s.progress), 0);
        this.peakProgress = this.cycleMaxProgress;
        this.lastProgress = last.progress;
        this.lastGoodAtMs = last.atMs;
        this.lastConfirmedAtMs = last.atMs;
        this.clusters = [];
        return { locked: true, active: true, moved: true, looped: false, progress: this.confirmedProgress };
      }
      return { locked: false, active: false, moved: false, looped: false, progress: sample.progress };
    }

    if (!sample || Math.abs(sample.rowFrac - this.lockedRowFrac) > LOCK_ROW_TOL) {
      this.missStreak++;
      this.pendingSpike = null;
      this.wrapStreak = 0;
      this.wrapHasInterior = false;
      this.wrapZeroBoundaryStreak = 0;
      this.postWrapReturnStreak = 0;
      if (this.missStreak >= FADE_MISS_COUNT && atMs - this.lastGoodAtMs >= FADE_MISS_MS) {
        this.active = false;
      }
      return { locked: true, active: this.active, moved: true, looped: this.looped, progress: null };
    }

    this.missStreak = 0;
    this.sampleCount++;
    this.lastGoodAtMs = atMs;
    this.active = true;

    if (!sample.boundary) {
      const nextRow = 0.8 * this.rowFrac + 0.2 * sample.rowFrac;
      this.rowFrac = Math.max(this.lockedRowFrac - 0.005, Math.min(this.lockedRowFrac + 0.005, nextRow));
      this.leftLevel = 0.8 * this.leftLevel + 0.2 * sample.leftLevel;
      this.rightLevel = 0.8 * this.rightLevel + 0.2 * sample.rightLevel;
    }

    if (this.looped) {
      this.lastProgress = sample.progress;
      return { locked: true, active: true, moved: true, looped: true, progress: sample.progress };
    }

    const firstP = this.firstProgress ?? 0;
    const wrapMinPeak = firstP <= START_NEAR_ZERO
      ? WRAP_MIN_PEAK_FROM_START
      : Math.min(WRAP_MIN_PEAK_CAP, Math.max(WRAP_MIN_PEAK_MID_BASE, firstP + WRAP_MIN_PEAK_MID_MARGIN));
    const wrapMaxCur = Math.min(WRAP_MAX_CURRENT, this.cycleMaxProgress - WRAP_MIN_DROP);
    const isWrapSample = this.cycleMaxProgress >= wrapMinPeak && sample.progress <= wrapMaxCur;

    if (isWrapSample) {
      this.pendingSpike = null;
      this.postWrapReturnStreak = 0;
      this.wrapStreak++;
      if (!sample.boundary) this.wrapHasInterior = true;
      if (sample.boundary && sample.progress === 0 && this.cycleMaxProgress >= WRAP_BOUNDARY_MIN_PEAK) {
        this.wrapZeroBoundaryStreak++;
      } else {
        this.wrapZeroBoundaryStreak = 0;
      }
      if (
        this.wrapStreak >= WRAP_CONFIRM_SAMPLES &&
        (this.wrapHasInterior || this.wrapZeroBoundaryStreak >= WRAP_CONFIRM_SAMPLES)
      ) {
        this.wraps++;
        this.wrapStreak = 0;
        this.wrapHasInterior = false;
        this.wrapZeroBoundaryStreak = 0;
        this.confirmedProgress = sample.progress;
        this.cycleMaxProgress = sample.progress;
        this.lastProgress = sample.progress;
        this.lastConfirmedAtMs = atMs;
        if (firstP <= START_NEAR_ZERO || this.wrapped) {
          this.looped = true;
        } else {
          this.wrapped = true;
        }
      }
      return { locked: true, active: true, moved: true, looped: this.looped, progress: this.confirmedProgress };
    }

    this.wrapStreak = 0;
    this.wrapHasInterior = false;
    this.wrapZeroBoundaryStreak = 0;

    const dtSec = Math.max(0.001, (atMs - this.lastConfirmedAtMs) / 1000);
    const maxForwardStep = Math.max(SPIKE_STEP_MIN, (dtSec / 3) * SPIKE_RATE_MULT);

    let accepted = false;
    if (sample.progress > this.confirmedProgress + maxForwardStep) {
      if (this.pendingSpike && sample.progress >= this.pendingSpike.progress - SPIKE_CONFIRM_TOL) {
        this.pendingSpike = null;
        this.confirmedProgress = sample.progress;
        accepted = true;
      } else {
        this.pendingSpike = { progress: sample.progress, atMs };
      }
    } else if (sample.progress >= this.confirmedProgress - MINOR_JITTER_DROP) {
      this.pendingSpike = null;
      this.confirmedProgress = Math.max(this.confirmedProgress, sample.progress);
      accepted = true;
    } else {
      this.pendingSpike = null;
      if (this.wrapped) this.postWrapReturnStreak = 0;
    }

    if (accepted) {
      this.lastConfirmedAtMs = atMs;
      this.lastProgress = sample.progress;
      this.cycleMaxProgress = Math.max(this.cycleMaxProgress, this.confirmedProgress);
      this.peakProgress = Math.max(this.peakProgress ?? 0, this.confirmedProgress);

      if (this.wrapped) {
        if (sample.progress >= firstP - RETURN_TOLERANCE) {
          this.postWrapReturnStreak++;
          if (this.postWrapReturnStreak >= RETURN_CONFIRM_SAMPLES) {
            this.looped = true;
          }
        } else {
          this.postWrapReturnStreak = 0;
        }
      }
    }

    return { locked: true, active: true, moved: true, looped: this.looped, progress: this.confirmedProgress };
  }

  snapshot(): PlaybarSnapshot {
    return {
      locked: this.locked,
      active: this.active,
      row: round3(this.locked ? this.rowFrac : null),
      samples: this.sampleCount,
      first: round3(this.firstProgress),
      max: round3(this.peakProgress),
      last: round3(this.lastProgress),
      wraps: this.wraps,
      looped: this.looped,
    };
  }
}
