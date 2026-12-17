import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { open, rm } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import type { DeviceDriver } from "./device-driver.js";
import { boundedStreamPull, pinnedFileConfinement } from "./file-confinement.js";
import { localSessionDir, playableMp4Size, ScratchStream } from "./local-recorder.js";
import {
  connectMediaTcpStream,
  getWdaBroadcastState,
  getWdaScreenshotStreamState,
  MediaStreamError,
  parseAudioSpecificConfig,
  startWdaBroadcast,
  startWdaScreenshotStream,
  stopWdaBroadcast,
  stopWdaScreenshotStream,
  WDA_BROADCAST_AUDIO_PORT,
  WDA_BROADCAST_VIDEO_PORT,
  WDA_SCREENSHOT_VIDEO_PORT,
  wdaStartMayComplete,
  wrapAdtsFrame,
  type AudioSpecificConfig,
  type MediaPacket,
  type MediaStreamEnd,
  type MediaTcpStream,
} from "./media-stream.js";

export type LocalClipMethod = "ios_broadcast" | "ios_h264_stream" | "adb_screenrecord" | "frame_capture";

export interface LocalVideoClipOptions {
  platform: "android" | "ios";
  sessionId: string;
  /** Scratch files live under `<artifactDir>/sessions/<session id>/` and are removed after each clip. */
  artifactDir: string;
  driver: Pick<DeviceDriver, "streamFrame">;
  serial?: string;
  adbPath?: string;
  ffmpegPath?: string;
  /** On iOS, the runner whose ReplayKit Broadcast (else screenshot stream) the clips are cut from. */
  wdaUrl?: string;
  /** Default 9300. */
  wdaVideoPort?: number;
  /** Default 9301. */
  wdaAudioPort?: number;
  /** Default 9302. */
  wdaScreenshotVideoPort?: number;
  wdaFetch?: typeof fetch;
  /** Take the app's audio with a Broadcast, default true. */
  audio?: boolean;
  /** Still frames taken from each clip, default 4, clamped to 1..8. */
  framesPerClip?: number;
}

export interface LocalClipFrame {
  timestampSeconds: number;
  png: Uint8Array;
}

export interface LocalClipAudio {
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
}

export interface LocalVideoClipCaptureOptions {
  /** Aborting ends recording early and returns a playable clip for the duration recorded so far. */
  stopSignal?: AbortSignal;
}

export interface LocalVideoClip {
  method: LocalClipMethod;
  seconds: number;
  mp4: Uint8Array;
  /** True when the clip carries the app's audio track. */
  hasAudio: boolean;
  /** The audio as 16 kHz mono AAC in an M4A file, present only when `hasAudio` is true and extraction succeeded. */
  audioFile?: LocalClipAudio;
  frames: LocalClipFrame[];
  warning?: string;
}

export const CLIP_SECONDS_MIN = 1;
export const CLIP_SECONDS_MAX = 60;
export const CLIP_MAX_BYTES = 64 * 1024 * 1024;
const FRAME_MAX_BYTES = 8 * 1024 * 1024;
const AUDIO_MAX_BYTES = 24 * 1024 * 1024;
const FRAME_SCALE = "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease";
const FRAMES_DEFAULT = 4;
const FRAMES_MAX = 8;
const FIRST_PACKET_MS = 5000;
const KEY_FRAME_WAIT_MS = 5000;
const CLIP_GRACE_MS = 300;
const PHONE_STOP_TIMEOUT_MS = 10_000;
const PID_WAIT_MS = 2000;
const FLUSH_WAIT_MS = 5000;
const KILL_WAIT_MS = 1000;
const FFMPEG_TIMEOUT_MS = 60_000;
const ADB_TIMEOUT_MS = 15_000;
const PULL_TIMEOUT_MS = 120_000;
const SCREENRECORD_EXTRA_MS = 20_000;
const SCREENRECORD_BIT_RATE = 4_000_000;
const FRAME_POLL_MS = 500;
const STDERR_TAIL = 2000;

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function lastLine(text: string): string {
  return text.trim().split("\n").at(-1)?.trim() ?? "";
}

function bounded(value: number | undefined, fallback: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value !== undefined && Number.isFinite(value) ? value : fallback));
}

/** Clamps a clip length to `CLIP_SECONDS_MIN..CLIP_SECONDS_MAX`. */
export function clipSeconds(seconds: number): number {
  return bounded(seconds, 4, CLIP_SECONDS_MIN, CLIP_SECONDS_MAX);
}

function tool(bin: string, args: string[], signal: AbortSignal): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"], signal });
    let stderr = "";
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-STDERR_TAIL);
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? -1, stderr }));
  });
}

function notFound(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && err.code === "ENOENT";
}

async function settlesWithin(promise: Promise<unknown>, ms: number): Promise<boolean> {
  const timer = new AbortController();
  try {
    return await Promise.race([
      promise.then(() => true, () => true),
      delay(ms, false, { signal: timer.signal }).catch(() => false),
    ]);
  } finally {
    timer.abort();
  }
}

async function ffmpeg(ffmpegPath: string, args: string[], signal: AbortSignal): Promise<void> {
  let done: { code: number; stderr: string };
  try {
    done = await tool(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-y", ...args], AbortSignal.any([signal, AbortSignal.timeout(FFMPEG_TIMEOUT_MS)]));
  } catch (err) {
    if (signal.aborted) throw err;
    throw new Error(notFound(err) ? `ffmpeg not found (${ffmpegPath})` : `ffmpeg: ${message(err)}`);
  }
  if (done.code !== 0) throw new Error(`ffmpeg exited ${done.code}: ${lastLine(done.stderr)}`);
}

async function readOwned(path: string, maxBytes: number): Promise<Uint8Array | undefined> {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW).catch((err: unknown) => {
    if (notFound(err)) return undefined;
    throw err;
  });
  if (!file) return undefined;
  try {
    const { size } = await file.stat();
    if (size === 0) return undefined;
    if (size > maxBytes) throw new Error(`${path} is ${size} bytes, over the ${maxBytes}-byte limit`);
    return new Uint8Array(await file.readFile());
  } finally {
    await file.close();
  }
}

async function firstKeyFrame(accepted: Promise<void>, ended: Promise<MediaStreamEnd>, signal: AbortSignal): Promise<void> {
  const timer = new AbortController();
  try {
    const outcome = await Promise.race([
      accepted.then(() => "accepted" as const),
      ended.then(() => "ended" as const),
      delay(KEY_FRAME_WAIT_MS, "timeout" as const, { signal: AbortSignal.any([signal, timer.signal]) }).catch(() => "cancelled" as const),
    ]);
    if (outcome === "ended") throw new MediaStreamError("the stream ended before a decodable keyframe");
    if (outcome === "timeout") throw new MediaStreamError(`no decodable keyframe within ${KEY_FRAME_WAIT_MS} ms`);
    if (outcome === "cancelled") throw new MediaStreamError("cancelled before a decodable keyframe");
  } finally {
    timer.abort();
  }
}

interface Recorded {
  mp4Path: string;
  hasAudio: boolean;
  videoSeconds?: number;
  warning?: string;
}

type StreamMethod = "ios_broadcast" | "ios_h264_stream";

interface StreamTarget {
  wdaUrl: string;
  host: string;
  videoPort: number;
  audioPort: number;
  screenshotPort: number;
  audio: boolean;
  ffmpegPath: string;
  fetch?: typeof fetch;
}

function streamTarget(options: LocalVideoClipOptions): StreamTarget | undefined {
  if (options.platform !== "ios" || !options.wdaUrl) return undefined;
  let host: string;
  try {
    host = new URL(options.wdaUrl).hostname.replace(/^\[(.*)\]$/, "$1");
  } catch {
    return undefined;
  }
  if (!host) return undefined;
  const port = (value: number | undefined, fallback: number) =>
    value !== undefined && Number.isInteger(value) && value >= 1 && value <= 65535 ? value : fallback;
  return {
    wdaUrl: options.wdaUrl,
    host,
    videoPort: port(options.wdaVideoPort, WDA_BROADCAST_VIDEO_PORT),
    audioPort: port(options.wdaAudioPort, WDA_BROADCAST_AUDIO_PORT),
    screenshotPort: port(options.wdaScreenshotVideoPort, WDA_SCREENSHOT_VIDEO_PORT),
    audio: options.audio !== false,
    ffmpegPath: options.ffmpegPath ?? "ffmpeg",
    ...(options.wdaFetch ? { fetch: options.wdaFetch } : {}),
  };
}

class IosStream {
  private method: StreamMethod | undefined;
  readonly failures: string[] = [];
  private owned = false;

  constructor(private readonly target: StreamTarget) {}

  async start(signal: AbortSignal): Promise<StreamMethod | undefined> {
    if (await this.attempt("ios_broadcast", signal)) return "ios_broadcast";
    if (!signal.aborted && await this.attempt("ios_h264_stream", signal)) return "ios_h264_stream";
  }

  private videoPort(method: StreamMethod): number {
    return method === "ios_broadcast" ? this.target.videoPort : this.target.screenshotPort;
  }

  private async attempt(method: StreamMethod, signal: AbortSignal): Promise<boolean> {
    const { wdaUrl, fetch, host } = this.target;
    this.method = method;
    const broadcast = method === "ios_broadcast";
    let probe: MediaTcpStream | undefined;
    try {
      if ((await (broadcast ? getWdaBroadcastState : getWdaScreenshotStreamState)(wdaUrl, { fetch, signal })) === "idle") {
        await (broadcast ? startWdaBroadcast : startWdaScreenshotStream)(wdaUrl, { fetch, signal }).catch((err: unknown) => {
          this.owned = wdaStartMayComplete(err);
          throw err;
        });
        this.owned = true;
      }
      let config = false;
      let keyed!: () => void;
      const keyFrame = new Promise<void>((resolve) => (keyed = resolve));
      probe = await connectMediaTcpStream({
        host,
        port: this.videoPort(method),
        signal,
        firstPacketTimeoutMs: FIRST_PACKET_MS,
        onPacket: (packet) => {
          if (packet.config) config = true;
          else if (config && packet.keyFrame && packet.payload.length > 0) keyed();
        },
      });
      await firstKeyFrame(keyFrame, probe.ended, signal);
      return true;
    } catch (err) {
      this.failures.push(`${method}: ${message(err)}`);
      const stopped = await this.stop();
      if (stopped) this.failures.push(stopped);
      this.method = undefined;
      return false;
    } finally {
      probe?.close();
    }
  }

  async record(seconds: number, dir: string, signal: AbortSignal, stopSignal?: AbortSignal): Promise<Recorded> {
    const method = this.method;
    if (!method) throw new MediaStreamError("the phone's stream is not running");
    const { host, audioPort, ffmpegPath } = this.target;
    const withAudio = method === "ios_broadcast" && this.target.audio;
    const videoFile = await ScratchStream.create(dir, "video", "h264");
    let audioFile: ScratchStream | undefined;
    const window = BigInt(Math.round(seconds * 1_000_000));
    let videoConfig: Uint8Array | undefined;
    let audioConfig: AudioSpecificConfig | undefined;
    let awaitingKeyFrame = true;
    let base: bigint | undefined;
    let lastVideoUs = 0n;
    let keyed!: () => void;
    const keyFrame = new Promise<void>((resolve) => (keyed = resolve));
    const inWindow = (ptsUs: bigint) => base !== undefined && ptsUs >= base && ptsUs <= base + window;
    const onVideo = (packet: MediaPacket) => {
      if (packet.config) {
        videoConfig = packet.payload;
        awaitingKeyFrame = true;
        return;
      }
      if (packet.payload.length === 0 || !videoConfig || (awaitingKeyFrame && !packet.keyFrame)) return;
      base ??= packet.ptsUs;
      if (!inWindow(packet.ptsUs)) return;
      awaitingKeyFrame = false;
      const payload = packet.keyFrame ? Buffer.concat([videoConfig, packet.payload]) : packet.payload;
      if (!videoFile.append(payload, packet.ptsUs - base, packet.keyFrame)) return;
      lastVideoUs = packet.ptsUs - base;
      if (packet.keyFrame) keyed();
    };
    const onAudio = (packet: MediaPacket) => {
      if (packet.config) {
        try {
          audioConfig = parseAudioSpecificConfig(packet.payload);
        } catch {
          audioConfig = undefined;
        }
        return;
      }
      if (!audioConfig || packet.payload.length === 0 || base === undefined || !inWindow(packet.ptsUs)) return;
      audioFile?.append(wrapAdtsFrame(packet.payload, audioConfig), packet.ptsUs - base, true);
    };
    const done = new AbortController();
    const linked = AbortSignal.any([signal, done.signal]);
    const waitSignal = stopSignal ? AbortSignal.any([linked, stopSignal]) : linked;
    let video: MediaTcpStream | undefined;
    let audio: Promise<MediaTcpStream | undefined> | undefined;
    const warnings: string[] = [];
    const startedAt = Date.now();
    try {
      if (withAudio) audioFile = await ScratchStream.create(dir, "audio", "aac");
      try {
        video = await connectMediaTcpStream({ host, port: this.videoPort(method), signal: linked, firstPacketTimeoutMs: FIRST_PACKET_MS, onPacket: onVideo });
        videoFile.attach(video);
        if (audioFile) {
          audio = connectMediaTcpStream({
            host,
            port: audioPort,
            signal: linked,
            firstPacketTimeoutMs: seconds * 1000 + KEY_FRAME_WAIT_MS,
            onPacket: onAudio,
          }).then((stream) => {
            audioFile?.attach(stream);
            return stream;
          }, () => undefined);
        }
        await firstKeyFrame(keyFrame, video.ended, linked);
        if (!waitSignal.aborted) {
          await Promise.race([delay(seconds * 1000 + CLIP_GRACE_MS, undefined, { signal: waitSignal }).catch(() => undefined), video.ended]);
        }
        if (signal.aborted) throw new MediaStreamError("the clip was cancelled");
      } finally {
        done.abort();
        video?.close();
        (await audio)?.close();
      }
      for (const [file, what] of [[videoFile, "video"], [audioFile, "audio"]] as const) {
        const warning = await file?.close();
        if (warning) warnings.push(`${what}: ${warning}`);
      }
    } catch (err) {
      await Promise.all([videoFile.close(), audioFile?.close()].map((closing) => closing?.catch(() => undefined)));
      throw err;
    }
    if (videoFile.packets === 0) throw new MediaStreamError("the stream delivered no decodable video");
    if (!videoFile.path) throw new MediaStreamError("missing video scratch path");
    const audioPath = audioFile && audioFile.packets > 0 ? audioFile.path : undefined;
    const hasAudio = audioPath !== undefined;
    const mp4Path = join(dir, "clip.mp4");
    const inputs = ["-f", "mpegts", "-i", videoFile.path];
    if (hasAudio) inputs.push("-f", "mpegts", "-i", audioPath);
    await ffmpeg(ffmpegPath, [
      "-copyts", ...inputs, "-map", "0:v:0", ...(hasAudio ? ["-map", "1:a:0"] : []), "-c", "copy", "-movflags", "+faststart", "-f", "mp4", mp4Path,
    ], signal);
    if ((await playableMp4Size(mp4Path)) === undefined) throw new MediaStreamError("ffmpeg wrote no playable MP4");
    const ptsSeconds = Number(lastVideoUs) / 1_000_000;
    const elapsedSeconds = Math.min(seconds, Math.max(0.1, (Date.now() - startedAt) / 1000));
    const videoSeconds = ptsSeconds > 0 ? Math.min(seconds, ptsSeconds) : elapsedSeconds;
    return { mp4Path, hasAudio, videoSeconds, ...(warnings.length ? { warning: warnings.join("; ") } : {}) };
  }

  async stop(): Promise<string | undefined> {
    const method = this.method;
    if (!method || !this.owned) return undefined;
    this.owned = false;
    const stop = method === "ios_broadcast" ? stopWdaBroadcast : stopWdaScreenshotStream;
    try {
      await stop(this.target.wdaUrl, { fetch: this.target.fetch, timeoutMs: PHONE_STOP_TIMEOUT_MS });
      return undefined;
    } catch (err) {
      return `could not stop the phone's ${method === "ios_broadcast" ? "Broadcast" : "screenshot stream"}: ${message(err)}`;
    }
  }
}

async function screenrecordClip(
  options: LocalVideoClipOptions,
  serial: string,
  seconds: number,
  dir: string,
  signal: AbortSignal,
  stopSignal?: AbortSignal,
): Promise<Recorded> {
  const adbPath = options.adbPath ?? "adb";
  const remotePath = `/data/local/tmp/lusor-clip-${randomUUID()}.mp4`;
  const limit = Math.max(1, Math.ceil(seconds));
  const adb = (args: string[], timeoutMs: number, abort?: AbortSignal) =>
    tool(adbPath, ["-s", serial, ...args], abort ? AbortSignal.any([abort, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs));
  const script = `'echo $$; exec screenrecord --bit-rate ${SCREENRECORD_BIT_RATE} --time-limit ${limit} "$1"'`;
  const startedAt = Date.now();
  let stoppedEarly = false;
  let stoppedAt: number | undefined;
  try {
    let pid: string | undefined;
    let exited = false;
    let exitCode = -1;
    let spawnError: unknown;
    let stderr = "";
    let pidSeen!: () => void;
    let exitSeen!: () => void;
    const pidRead = new Promise<void>((resolve) => (pidSeen = resolve));
    const exit = new Promise<void>((resolve) => (exitSeen = resolve));
    const timeout = AbortSignal.timeout(limit * 1000 + SCREENRECORD_EXTRA_MS);
    const runSignal = AbortSignal.any([signal, timeout]);
    const child = spawn(adbPath, ["-s", serial, "shell", "sh", "-c", script, "_", remotePath], {
      stdio: ["ignore", "pipe", "pipe"],
      signal: runSignal,
    });
    let stdout = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      if (stdout.includes("\n")) return;
      stdout += chunk;
      const newline = stdout.indexOf("\n");
      if (newline < 0) return;
      const line = stdout.slice(0, newline).trim();
      if (/^\d+$/.test(line)) pid = line;
      pidSeen();
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-STDERR_TAIL);
    });
    child.on("error", (err) => {
      spawnError = err;
      exited = true;
      pidSeen();
      exitSeen();
    });
    child.on("close", (code) => {
      exitCode = code ?? -1;
      exited = true;
      pidSeen();
      exitSeen();
    });

    const stopEarly = async () => {
      if (exited || signal.aborted) return;
      stoppedEarly = true;
      stoppedAt ??= Date.now();
      await settlesWithin(pidRead, PID_WAIT_MS);
      if (pid && !exited && !signal.aborted) {
        await adb(["shell", "kill", "-INT", pid], ADB_TIMEOUT_MS, signal).catch(() => undefined);
      }
      if (!exited && !(await settlesWithin(exit, FLUSH_WAIT_MS))) {
        child.kill("SIGTERM");
        if (!exited && !(await settlesWithin(exit, KILL_WAIT_MS))) child.kill("SIGKILL");
      }
    };

    let stopping: Promise<void> | undefined;
    const onStop = () => {
      stopping ??= stopEarly();
    };
    if (stopSignal) {
      if (stopSignal.aborted) onStop();
      else stopSignal.addEventListener("abort", onStop, { once: true });
    }
    try {
      await exit;
      if (stopping) await stopping;
    } finally {
      stopSignal?.removeEventListener("abort", onStop);
    }

    if (signal.aborted) throw new MediaStreamError("the clip was cancelled");
    if (timeout.aborted) throw new Error("screenrecord timed out");
    if (spawnError !== undefined) throw spawnError;
    if (!stoppedEarly && exitCode !== 0) {
      throw new Error(`screenrecord exited ${exitCode}: ${lastLine(stderr)}`);
    }

    const mp4Path = join(dir, "clip.mp4");
    const maxBytes = Math.min(CLIP_MAX_BYTES, Math.ceil((SCREENRECORD_BIT_RATE / 8) * limit * 2) + 16 * 1024 * 1024);
    const pulled = await boundedStreamPull({
      source: { kind: "command", command: adbPath, args: ["-s", serial, "exec-out", "cat", remotePath], stderrLimit: STDERR_TAIL },
      maxBytes,
      timeoutMs: PULL_TIMEOUT_MS,
      signal,
      dest: { path: mp4Path, root: dir, validate: async (partPath) => (await playableMp4Size(partPath)) !== undefined },
    });
    if (pulled.overflowed) throw new Error(`the pulled clip exceeded ${maxBytes} bytes`);
    if (pulled.validationFailed) throw new Error("the pulled clip is not a playable MP4");
    if (!pulled.ok) throw new Error(`adb exec-out failed: ${lastLine(pulled.stderr ?? "") || `exit ${pulled.code ?? -1}`}`);
    return {
      mp4Path,
      hasAudio: false,
      ...(stoppedEarly ? { videoSeconds: Math.min(seconds, Math.max(0.1, ((stoppedAt ?? Date.now()) - startedAt) / 1000)) } : {}),
    };
  } finally {
    const cleanup = await adb(["shell", "rm", "-f", remotePath], ADB_TIMEOUT_MS).catch((err: unknown) => ({ code: -1, stderr: message(err) }));
    if (cleanup.code !== 0) console.warn(`[clip] could not remove ${remotePath} from the device: ${lastLine(cleanup.stderr) || `exit ${cleanup.code}`}`);
  }
}

function frameExtension(mimeType: string): string {
  if (/jpe?g/i.test(mimeType)) return "jpg";
  return /webp/i.test(mimeType) ? "webp" : "png";
}

async function frameClip(
  driver: Pick<DeviceDriver, "streamFrame">,
  seconds: number,
  dir: string,
  ffmpegPath: string,
  signal: AbortSignal,
  stopSignal?: AbortSignal,
): Promise<Recorded> {
  if (signal.aborted) throw new MediaStreamError("the clip was cancelled");
  const shots: Array<{ file: string; at: number }> = [];
  const startedAt = Date.now();
  const until = startedAt + seconds * 1000;
  const pollSignal = stopSignal ? AbortSignal.any([signal, stopSignal]) : signal;
  let stoppedEarly = false;
  while (Date.now() < until && !signal.aborted && !stopSignal?.aborted) {
    const began = Date.now();
    const outcome = await driver.streamFrame({ maxAgeMs: 1000 }, pollSignal).catch(() => undefined);
    if (outcome?.answered) {
      const { data, mimeType, takenAtMs } = outcome.reply;
      const at = takenAtMs !== undefined && Number.isFinite(takenAtMs) ? takenAtMs : Date.now();
      if (at > (shots.at(-1)?.at ?? -Infinity)) {
        const file = `shot-${String(shots.length + 1).padStart(5, "0")}.${frameExtension(mimeType)}`;
        await pinnedFileConfinement.writeOwnerFile(join(dir, file), data);
        shots.push({ file, at });
      }
    }
    if (stopSignal?.aborted) {
      stoppedEarly = true;
      break;
    }
    const wait = FRAME_POLL_MS - (Date.now() - began);
    if (wait > 0) await delay(Math.min(wait, Math.max(0, until - Date.now())), undefined, { signal: pollSignal }).catch(() => undefined);
  }
  if (signal.aborted) throw new MediaStreamError("the clip was cancelled");
  if (stopSignal?.aborted) stoppedEarly = true;
  if (shots.length === 0) {
    const outcome = await driver.streamFrame({ maxAgeMs: 1000 }, signal).catch(() => undefined);
    if (signal.aborted) throw new MediaStreamError("the clip was cancelled");
    if (outcome?.answered) {
      const { data, mimeType, takenAtMs } = outcome.reply;
      const at = takenAtMs !== undefined && Number.isFinite(takenAtMs) ? takenAtMs : Date.now();
      const file = `shot-${String(shots.length + 1).padStart(5, "0")}.${frameExtension(mimeType)}`;
      await pinnedFileConfinement.writeOwnerFile(join(dir, file), data);
      shots.push({ file, at });
    }
  }
  const last = shots.at(-1);
  if (!last) throw new MediaStreamError("no screenshots were captured");
  const stoppedAt = Date.now();
  const elapsedMs = Math.max(0, stoppedAt - startedAt);
  const rawSpanMs = Math.max(0, last.at - shots[0]!.at);
  const targetTotalMs = stoppedEarly ? Math.min(seconds * 1000, Math.max(elapsedMs, rawSpanMs)) : seconds * 1000;
  const tailMs = Math.max(
    50,
    stoppedEarly ? Math.min(FRAME_POLL_MS, Math.max(100, targetTotalMs - rawSpanMs)) : Math.max(FRAME_POLL_MS, targetTotalMs - rawSpanMs),
  );
  const endAt = last.at + tailMs;
  const segmentSeconds = (from: number, to: number) => Math.max(0.05, Math.min(seconds, (to - from) / 1000));
  const lines = ["ffconcat version 1.0"];
  let totalSeconds = 0;
  shots.forEach((shot, i) => {
    const dur = segmentSeconds(shot.at, shots[i + 1]?.at ?? endAt);
    totalSeconds += dur;
    lines.push(`file '${shot.file}'`, `duration ${dur.toFixed(3)}`);
  });
  lines.push(`file '${last.file}'`);
  const listPath = join(dir, "shots.ffconcat");
  await pinnedFileConfinement.writeOwnerFile(listPath, `${lines.join("\n")}\n`);
  const mp4Path = join(dir, "clip.mp4");
  await ffmpeg(ffmpegPath, [
    "-f", "concat", "-safe", "0", "-i", listPath, "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", "-f", "mp4", mp4Path,
  ], signal);
  if ((await playableMp4Size(mp4Path)) === undefined) throw new MediaStreamError("ffmpeg wrote no playable MP4");
  const videoSeconds = Math.min(seconds, Math.max(0.1, Math.round(totalSeconds * 1000) / 1000));
  return { mp4Path, hasAudio: false, videoSeconds };
}

async function extractFrames(
  recorded: Recorded,
  dir: string,
  seconds: number,
  count: number,
  ffmpegPath: string,
  signal: AbortSignal,
): Promise<LocalClipFrame[]> {
  const span = Math.max(0, Math.min(seconds, recorded.videoSeconds ?? seconds));
  const times = [...new Set(Array.from({ length: count }, (_, i) => Math.floor(((span * (i + 0.5)) / count) * 1000) / 1000))];
  const frames: LocalClipFrame[] = [];
  let failure: unknown;
  const grab = async (at: number | undefined, index: number) => {
    const out = join(dir, `frame-${index}.png`);
    const seek = at === undefined ? [] : ["-ss", at.toFixed(3)];
    try {
      await ffmpeg(ffmpegPath, [...seek, "-i", recorded.mp4Path, "-frames:v", "1", "-vf", FRAME_SCALE, "-update", "1", "-f", "image2", "-c:v", "png", out], signal);
      return await readOwned(out, FRAME_MAX_BYTES);
    } catch (err) {
      if (signal.aborted) throw err;
      failure = err;
      return undefined;
    }
  };
  for (const [index, at] of times.entries()) {
    const png = await grab(at, index);
    if (png) frames.push({ timestampSeconds: Math.round(at * 10) / 10, png });
  }
  if (frames.length === 0) {
    const png = await grab(undefined, times.length);
    if (png) frames.push({ timestampSeconds: 0, png });
  }
  if (frames.length === 0 && failure !== undefined) throw failure;
  return frames;
}

async function extractAudio(mp4Path: string, dir: string, ffmpegPath: string, signal: AbortSignal): Promise<LocalClipAudio | undefined> {
  const out = join(dir, "audio.m4a");
  await ffmpeg(ffmpegPath, ["-i", mp4Path, "-map", "0:a:0", "-vn", "-ac", "1", "-ar", "16000", "-c:a", "aac", "-b:a", "48k", "-f", "mp4", out], signal);
  const bytes = await readOwned(out, AUDIO_MAX_BYTES);
  return bytes ? { bytes, mimeType: "audio/mp4", filename: "clip.m4a" } : undefined;
}

/**
 * Captures short video clips of one local phone: on an iPhone from the runner's ReplayKit Broadcast (H.264 with the app's
 * audio), else its screenshot stream, started once for every clip; on Android with `screenrecord` (video only); and from
 * screenshots when neither works. Each clip comes back as an MP4, still PNG frames and, when it has sound, an M4A for a
 * transcriber. A stream that is already live is joined and left running. Scratch files are owner-only and removed after
 * each clip; call `close()` to stop a stream this capture started.
 */
export class LocalVideoClipCapture {
  private readonly sessionDir: string;
  private readonly framesPerClip: number;
  private stream: IosStream | undefined;
  private started: Promise<LocalClipMethod> | undefined;
  private startFailures: string[] = [];

  constructor(private readonly options: LocalVideoClipOptions) {
    this.sessionDir = localSessionDir(options.artifactDir, options.sessionId);
    this.framesPerClip = Math.round(bounded(options.framesPerClip, FRAMES_DEFAULT, 1, FRAMES_MAX));
  }

  /** Starts the phone's stream once and resolves the method clips will use. Later calls return the same answer. */
  start(signal?: AbortSignal): Promise<LocalClipMethod> {
    return (this.started ??= this.begin(signal ?? new AbortController().signal));
  }

  /** Why the clips fall back from the phone's own stream, when they do. */
  get startWarning(): string | undefined {
    return this.startFailures.length ? this.startFailures.join("; ") : undefined;
  }

  private async begin(signal: AbortSignal): Promise<LocalClipMethod> {
    await pinnedFileConfinement.ownerDir(this.sessionDir, this.options.artifactDir);
    if (this.options.platform === "android" && this.options.serial) return "adb_screenrecord";
    const target = streamTarget(this.options);
    if (!target) return "frame_capture";
    const stream = new IosStream(target);
    const method = await stream.start(signal);
    if (method) {
      this.stream = stream;
      return method;
    }
    this.startFailures = stream.failures;
    return "frame_capture";
  }

  /** Records up to `seconds` (clamped to 1..60) of the screen from now, stopping early when `options.stopSignal` aborts. */
  async capture(
    seconds: number,
    signal: AbortSignal = new AbortController().signal,
    options?: LocalVideoClipCaptureOptions,
  ): Promise<LocalVideoClip> {
    const method = await this.start(signal);
    const length = clipSeconds(seconds);
    const stopSignal = options?.stopSignal;
    const ffmpegPath = this.options.ffmpegPath ?? "ffmpeg";
    const dir = join(this.sessionDir, `clip-${randomUUID()}`);
    await pinnedFileConfinement.ownerDir(dir, this.options.artifactDir);
    try {
      const warnings: string[] = [];
      let used = method;
      let recorded: Recorded;
      try {
        recorded = method === "adb_screenrecord" && this.options.serial
          ? await screenrecordClip(this.options, this.options.serial, length, dir, signal, stopSignal)
          : this.stream ? await this.stream.record(length, dir, signal, stopSignal)
          : await frameClip(this.options.driver, length, dir, ffmpegPath, signal, stopSignal);
      } catch (err) {
        if (signal.aborted || method === "frame_capture") throw err;
        warnings.push(`${method}: ${message(err)}; this clip was taken from screenshots`);
        used = "frame_capture";
        recorded = await frameClip(this.options.driver, length, dir, ffmpegPath, signal, stopSignal);
      }
      if (recorded.warning) warnings.push(recorded.warning);
      const mp4 = await readOwned(recorded.mp4Path, CLIP_MAX_BYTES);
      if (!mp4) throw new MediaStreamError("the clip is empty");
      const actualSeconds = recorded.videoSeconds !== undefined && Number.isFinite(recorded.videoSeconds) && recorded.videoSeconds > 0
        ? Math.min(length, Math.round(recorded.videoSeconds * 1000) / 1000)
        : length;
      const frames = await extractFrames(recorded, dir, actualSeconds, this.framesPerClip, ffmpegPath, signal);
      let audioFile: LocalClipAudio | undefined;
      if (recorded.hasAudio) {
        audioFile = await extractAudio(recorded.mp4Path, dir, ffmpegPath, signal).catch((err: unknown) => {
          if (signal.aborted) throw err;
          warnings.push(`the clip's audio could not be extracted: ${message(err)}`);
          return undefined;
        });
      }
      return {
        method: used,
        seconds: actualSeconds,
        mp4,
        hasAudio: recorded.hasAudio,
        ...(audioFile ? { audioFile } : {}),
        frames,
        ...(warnings.length ? { warning: warnings.join("; ") } : {}),
      };
    } finally {
      const confined = await pinnedFileConfinement.ownerDir(dir, this.options.artifactDir).then(() => true, () => false);
      if (confined) await rm(dir, { recursive: true, force: true });
    }
  }

  /** Stops the phone's stream if this capture started it. Returns a warning when the phone did not confirm the stop. */
  async close(): Promise<string | undefined> {
    await this.started?.catch(() => undefined);
    const stream = this.stream;
    this.stream = undefined;
    return stream?.stop();
  }
}
