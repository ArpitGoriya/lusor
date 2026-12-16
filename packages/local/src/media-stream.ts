import { connect } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

/** The ReplayKit Broadcast H.264 listener on the phone. */
export const WDA_BROADCAST_VIDEO_PORT = 9300;
/** The ReplayKit Broadcast AAC-LC app-audio listener, framed like the video and timed on the same clock. */
export const WDA_BROADCAST_AUDIO_PORT = 9301;
/** The runner's screenshot-sourced H.264 listener, the fallback when Broadcast is unavailable. */
export const WDA_SCREENSHOT_VIDEO_PORT = 9302;

export const MEDIA_CONFIG_FLAG = 1n << 63n;
export const MEDIA_KEY_FRAME_FLAG = 1n << 62n;
export const MEDIA_PTS_MASK = (1n << 62n) - 1n;
export const MEDIA_MAX_PACKET_BYTES = 8 * 1024 * 1024;

const HEADER_BYTES = 12;

/**
 * One access unit. Video payloads are Annex-B H.264 (a `config` packet carries SPS and PPS); audio payloads are raw
 * AAC-LC frames (a `config` packet carries the 2-byte AudioSpecificConfig). `ptsUs` is in microseconds.
 */
export interface MediaPacket {
  ptsUs: bigint;
  config: boolean;
  keyFrame: boolean;
  payload: Uint8Array;
}

export class MediaStreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaStreamError";
  }
}

/** Splits a byte stream of 12-byte big-endian headers (`u64 pts_flags`, `u32 length`) and payloads into packets. */
export class MediaPacketDecoder {
  private chunks: Uint8Array[] = [];
  private buffered = 0;
  private header: { ptsFlags: bigint; length: number } | undefined;

  constructor(private readonly maxPacketBytes = MEDIA_MAX_PACKET_BYTES) {}

  push(chunk: Uint8Array): MediaPacket[] {
    if (chunk.length > 0) {
      this.chunks.push(chunk);
      this.buffered += chunk.length;
    }
    const packets: MediaPacket[] = [];
    for (;;) {
      if (!this.header) {
        if (this.buffered < HEADER_BYTES) break;
        const head = this.take(HEADER_BYTES);
        const view = new DataView(head.buffer, head.byteOffset, HEADER_BYTES);
        const length = view.getUint32(8);
        if (length > this.maxPacketBytes) {
          throw new MediaStreamError(`media packet of ${length} bytes exceeds the ${this.maxPacketBytes}-byte limit`);
        }
        this.header = { ptsFlags: view.getBigUint64(0), length };
      }
      if (this.buffered < this.header.length) break;
      const { ptsFlags, length } = this.header;
      this.header = undefined;
      packets.push({
        ptsUs: ptsFlags & MEDIA_PTS_MASK,
        config: (ptsFlags & MEDIA_CONFIG_FLAG) !== 0n,
        keyFrame: (ptsFlags & MEDIA_KEY_FRAME_FLAG) !== 0n,
        payload: this.take(length),
      });
    }
    return packets;
  }

  private take(n: number): Uint8Array {
    this.buffered -= n;
    const first = this.chunks[0];
    if (n === 0) return new Uint8Array(0);
    if (first && first.length >= n) {
      if (first.length === n) this.chunks.shift();
      else this.chunks[0] = first.subarray(n);
      return first.subarray(0, n);
    }
    const out = new Uint8Array(n);
    let offset = 0;
    while (offset < n) {
      const chunk = this.chunks[0];
      const count = Math.min(chunk.length, n - offset);
      out.set(chunk.subarray(0, count), offset);
      offset += count;
      if (count === chunk.length) this.chunks.shift();
      else this.chunks[0] = chunk.subarray(count);
    }
    return out;
  }
}

const SAMPLE_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350] as const;

export interface AudioSpecificConfig {
  /** MPEG-4 audio object type, 1..4 (2 is AAC-LC). */
  objectType: number;
  samplingFrequencyIndex: number;
  sampleRate: number;
  channelConfiguration: number;
}

export function parseAudioSpecificConfig(bytes: Uint8Array): AudioSpecificConfig {
  if (bytes.length < 2) throw new MediaStreamError(`AudioSpecificConfig needs 2 bytes, got ${bytes.length}`);
  const [first, second] = bytes;
  const objectType = first >> 3;
  const samplingFrequencyIndex = ((first & 0x07) << 1) | (second >> 7);
  const channelConfiguration = (second >> 3) & 0x0f;
  if (objectType < 1 || objectType > 4) throw new MediaStreamError(`unsupported AAC object type ${objectType}`);
  const sampleRate = SAMPLE_RATES[samplingFrequencyIndex];
  if (sampleRate === undefined) throw new MediaStreamError(`unsupported sampling frequency index ${samplingFrequencyIndex}`);
  if (channelConfiguration < 1 || channelConfiguration > 7) {
    throw new MediaStreamError(`unsupported channel configuration ${channelConfiguration}`);
  }
  return { objectType, samplingFrequencyIndex, sampleRate, channelConfiguration };
}

const ADTS_HEADER_BYTES = 7;
const ADTS_MAX_FRAME_BYTES = 0x1fff;

/** Prepends a 7-byte ADTS header (MPEG-4, no CRC) to one raw AAC access unit. */
export function wrapAdtsFrame(rawAac: Uint8Array, config: AudioSpecificConfig): Uint8Array {
  const frameLength = rawAac.length + ADTS_HEADER_BYTES;
  if (frameLength > ADTS_MAX_FRAME_BYTES) throw new MediaStreamError(`AAC frame of ${rawAac.length} bytes does not fit an ADTS frame`);
  const { objectType, samplingFrequencyIndex: freq, channelConfiguration: channels } = config;
  const out = new Uint8Array(frameLength);
  out[0] = 0xff;
  out[1] = 0xf1;
  out[2] = ((objectType - 1) << 6) | (freq << 2) | (channels >> 2);
  out[3] = ((channels & 0x03) << 6) | (frameLength >> 11);
  out[4] = (frameLength >> 3) & 0xff;
  out[5] = ((frameLength & 0x07) << 5) | 0x1f;
  out[6] = 0xfc;
  out.set(rawAac, ADTS_HEADER_BYTES);
  return out;
}

const TS_PACKET_BYTES = 188;
const TS_PAYLOAD_BYTES = 184;
const PMT_PID = 0x1000;
const ES_PID = 0x100;
const PTS_33_BITS = (1n << 33n) - 1n;
const ACCESS_UNIT_DELIMITER = new Uint8Array([0, 0, 0, 1, 0x09, 0xf0]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let crc = i << 24;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x80000000 ? (crc << 1) ^ 0x04c11db7 : crc << 1;
    table[i] = crc >>> 0;
  }
  return table;
})();

function crc32Mpeg(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ byte) & 0xff]) >>> 0;
  return crc;
}

function psiSection(body: number[]): Uint8Array {
  const crc = crc32Mpeg(new Uint8Array(body));
  return new Uint8Array([...body, crc >>> 24, (crc >>> 16) & 0xff, (crc >>> 8) & 0xff, crc & 0xff]);
}

function ptsBytes(marker: number, pts: bigint): number[] {
  const p = pts & PTS_33_BITS;
  return [
    marker | Number((p >> 29n) & 0x0en) | 1,
    Number((p >> 22n) & 0xffn),
    Number((p >> 14n) & 0xfen) | 1,
    Number((p >> 7n) & 0xffn),
    Number((p << 1n) & 0xfen) | 1,
  ];
}

function pcrBytes(pts: bigint): number[] {
  const base = pts & PTS_33_BITS;
  return [
    Number((base >> 25n) & 0xffn),
    Number((base >> 17n) & 0xffn),
    Number((base >> 9n) & 0xffn),
    Number((base >> 1n) & 0xffn),
    (Number(base & 1n) << 7) | 0x7e,
    0,
  ];
}

/**
 * Writes one H.264 or ADTS AAC elementary stream as MPEG-TS, keeping every access unit's own presentation time. The
 * phone's encoders only send a frame when the screen changes, so raw elementary streams would lose the timing.
 */
export class MpegTsWriter {
  private readonly continuity = new Map<number, number>();
  private wrotePsi = false;

  constructor(readonly codec: "h264" | "aac") {}

  /** Returns the TS packets for one access unit; `ptsUs` must not decrease between calls. */
  write(payload: Uint8Array, ptsUs: bigint, keyFrame: boolean): Uint8Array {
    const pts90k = (ptsUs * 9n) / 100n;
    const parts: Uint8Array[] = [];
    if (!this.wrotePsi || (this.codec === "h264" && keyFrame)) {
      parts.push(this.psiPacket(0, this.pat()), this.psiPacket(PMT_PID, this.pmt()));
      this.wrotePsi = true;
    }
    parts.push(this.packetize(this.pes(payload, pts90k), pts90k, keyFrame || this.codec === "aac"));
    return concat(parts);
  }

  private pat(): Uint8Array {
    return psiSection([0x00, 0xb0, 13, 0x00, 0x01, 0xc1, 0x00, 0x00, 0x00, 0x01, 0xe0 | (PMT_PID >> 8), PMT_PID & 0xff]);
  }

  private pmt(): Uint8Array {
    const streamType = this.codec === "h264" ? 0x1b : 0x0f;
    return psiSection([
      0x02, 0xb0, 18, 0x00, 0x01, 0xc1, 0x00, 0x00,
      0xe0 | (ES_PID >> 8), ES_PID & 0xff, 0xf0, 0x00,
      streamType, 0xe0 | (ES_PID >> 8), ES_PID & 0xff, 0xf0, 0x00,
    ]);
  }

  private pes(payload: Uint8Array, pts90k: bigint): Uint8Array {
    const video = this.codec === "h264";
    const delimiter = video && !(payload.length > 4 && (payload[4] & 0x1f) === 0x09) ? ACCESS_UNIT_DELIMITER : new Uint8Array(0);
    const bodyLength = 3 + 5 + delimiter.length + payload.length;
    const length = video || bodyLength > 0xffff ? 0 : bodyLength;
    const header = [0, 0, 1, video ? 0xe0 : 0xc0, length >> 8, length & 0xff, 0x80, 0x80, 5, ...ptsBytes(0x20, pts90k)];
    return concat([new Uint8Array(header), delimiter, payload]);
  }

  private nextContinuity(pid: number): number {
    const cc = this.continuity.get(pid) ?? 0;
    this.continuity.set(pid, (cc + 1) & 0x0f);
    return cc;
  }

  private psiPacket(pid: number, section: Uint8Array): Uint8Array {
    const packet = new Uint8Array(TS_PACKET_BYTES).fill(0xff);
    packet.set([0x47, 0x40 | (pid >> 8), pid & 0xff, 0x10 | this.nextContinuity(pid), 0x00]);
    packet.set(section, 5);
    return packet;
  }

  private packetize(pes: Uint8Array, pts90k: bigint, randomAccess: boolean): Uint8Array {
    const packets: Uint8Array[] = [];
    let offset = 0;
    while (offset < pes.length) {
      const first = offset === 0;
      const fields = first ? [(randomAccess ? 0x40 : 0) | 0x10, ...pcrBytes(pts90k)] : [];
      let adaptation = fields.length > 0 ? fields.length + 1 : 0;
      let room = TS_PAYLOAD_BYTES - adaptation;
      const remaining = pes.length - offset;
      if (remaining < room) {
        adaptation += room - remaining;
        room = remaining;
      }
      const packet = new Uint8Array(TS_PACKET_BYTES);
      packet[0] = 0x47;
      packet[1] = (first ? 0x40 : 0) | (ES_PID >> 8);
      packet[2] = ES_PID & 0xff;
      packet[3] = (adaptation > 0 ? 0x30 : 0x10) | this.nextContinuity(ES_PID);
      if (adaptation > 0) {
        packet[4] = adaptation - 1;
        if (adaptation > 1) {
          const body = fields.length > 0 ? fields : [0x00];
          packet.set(body, 5);
          packet.fill(0xff, 5 + body.length, 4 + adaptation);
        }
      }
      packet.set(pes.subarray(offset, offset + room), 4 + adaptation);
      offset += room;
      packets.push(packet);
    }
    return concat(packets);
  }
}

function concat(parts: Uint8Array[]): Uint8Array {
  if (parts.length === 1) return parts[0];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export type WdaStreamFailure = "unsupported" | "timeout" | "unreachable" | "refused" | "cancelled";

export class WdaStreamError extends Error {
  constructor(readonly kind: WdaStreamFailure, message: string, readonly status?: number) {
    super(message);
    this.name = "WdaStreamError";
  }
}

export interface WdaStreamControlOptions {
  fetch?: typeof fetch;
  /** Client bound on the call, default 25 s for a start and 10 s for a stop. */
  timeoutMs?: number;
  signal?: AbortSignal;
}

const BROADCAST_START_BODY = { timeout: 10, confirm_button_labels: ["Start Broadcast", "Start Sharing", "Start"] };
const BROADCAST_STOP_BODY = { timeout: 8, confirm_button_labels: ["Stop Broadcast", "Stop Sharing", "Stop"] };
const START_TIMEOUT_MS = 25_000;
const STOP_TIMEOUT_MS = 10_000;
const STATUS_TIMEOUT_MS = 5_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function wdaStreamCall(
  wdaUrl: string,
  path: string,
  body: Record<string, unknown> | undefined,
  options: WdaStreamControlOptions,
  defaultTimeoutMs: number,
): Promise<Record<string, unknown>> {
  const base = wdaUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) throw new WdaStreamError("unreachable", `WDA URL must start with http:// or https://, got '${wdaUrl}'`);
  const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let status: number;
  let json: unknown;
  try {
    const response = await (options.fetch ?? globalThis.fetch)(
      `${base}${path}`,
      body === undefined
        ? { method: "GET", signal }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal },
    );
    status = response.status;
    json = await response.json().catch(() => undefined);
  } catch (err) {
    if (options.signal?.aborted) throw new WdaStreamError("cancelled", `${path} was cancelled`);
    if (timeout.aborted) throw new WdaStreamError("timeout", `${path} timed out after ${timeoutMs} ms`);
    throw new WdaStreamError("unreachable", `${path}: ${err instanceof Error ? err.message : String(err)}`);
  }
  const value = isRecord(json) && isRecord(json.value) ? json.value : {};
  const error = typeof value.error === "string" ? value.error : undefined;
  if (status >= 200 && status < 300 && !error) return value;
  const detail = typeof value.message === "string" && value.message ? value.message : error ?? `HTTP ${status}`;
  const kind: WdaStreamFailure =
    status === 404 || status === 405 || status === 501 || error === "unknown command" || error === "unsupported operation" || error === "unknown method"
      ? "unsupported"
      : status === 408 || error === "timeout"
        ? "timeout"
        : "refused";
  throw new WdaStreamError(kind, `${path} failed (${status}): ${detail}`, status);
}

/** Starts a ReplayKit Broadcast, confirming the system picker; video then streams on port 9300 and app audio on 9301. */
export function startWdaBroadcast(wdaUrl: string, options: WdaStreamControlOptions = {}): Promise<Record<string, unknown>> {
  return wdaStreamCall(wdaUrl, "/stream/start", BROADCAST_START_BODY, options, START_TIMEOUT_MS);
}

export function stopWdaBroadcast(wdaUrl: string, options: WdaStreamControlOptions = {}): Promise<Record<string, unknown>> {
  return wdaStreamCall(wdaUrl, "/stream/stop", BROADCAST_STOP_BODY, options, STOP_TIMEOUT_MS);
}

/** Starts the screenshot-sourced H.264 stream on port 9302 (video only). */
export function startWdaScreenshotStream(
  wdaUrl: string,
  options: WdaStreamControlOptions & { body?: Record<string, unknown> } = {},
): Promise<Record<string, unknown>> {
  return wdaStreamCall(wdaUrl, "/stream/screenshot/start", options.body ?? {}, options, START_TIMEOUT_MS);
}

export function stopWdaScreenshotStream(wdaUrl: string, options: WdaStreamControlOptions = {}): Promise<Record<string, unknown>> {
  return wdaStreamCall(wdaUrl, "/stream/screenshot/stop", {}, options, STOP_TIMEOUT_MS);
}

export type WdaStreamState = "running" | "idle";

async function wdaStreamState(wdaUrl: string, path: string, running: string, options: WdaStreamControlOptions): Promise<WdaStreamState> {
  try {
    const value = await wdaStreamCall(wdaUrl, path, undefined, options, STATUS_TIMEOUT_MS);
    return value.state === running ? "running" : "idle";
  } catch (err) {
    if (err instanceof WdaStreamError && err.kind === "unsupported") return "idle";
    throw err;
  }
}

/**
 * Whether a ReplayKit Broadcast is live on the phone. A runner without the status route reads `idle`; an unreachable or
 * failing runner rejects with a `WdaStreamError`.
 */
export function getWdaBroadcastState(wdaUrl: string, options: WdaStreamControlOptions = {}): Promise<WdaStreamState> {
  return wdaStreamState(wdaUrl, "/stream", "broadcasting", options);
}

/**
 * Whether the screenshot-sourced H.264 stream is live on the phone. A runner without the status route reads `idle`; an
 * unreachable or failing runner rejects with a `WdaStreamError`.
 */
export function getWdaScreenshotStreamState(wdaUrl: string, options: WdaStreamControlOptions = {}): Promise<WdaStreamState> {
  return wdaStreamState(wdaUrl, "/stream/screenshot", "capturing", options);
}

/**
 * Whether a start that rejected may still bring the capture up on the phone: the caller cancelled it or gave up waiting
 * before the runner answered. A start the runner itself refused or timed out leaves nothing running.
 */
export function wdaStartMayComplete(err: unknown): boolean {
  return err instanceof WdaStreamError && (err.kind === "cancelled" || (err.kind === "timeout" && err.status === undefined));
}

export interface MediaStreamEnd {
  reason: "closed" | "ended" | "aborted" | "error";
  error?: Error;
}

export interface MediaTcpStream {
  /** Settles once the connection is gone, whatever ended it. Never rejects. */
  readonly ended: Promise<MediaStreamEnd>;
  close(): void;
  /** Stops reading from the connection until `resume()`, so a slow consumer holds the phone back through TCP. */
  pause(): void;
  resume(): void;
}

export interface MediaTcpStreamOptions {
  host: string;
  port: number;
  /** Called for every packet, the first one included. A throw ends the stream with reason `error`. */
  onPacket(packet: MediaPacket): void;
  signal?: AbortSignal;
  /** How long to keep connecting until the first packet arrives, default 5000 ms. */
  firstPacketTimeoutMs?: number;
  /** Pause between connection attempts, default 300 ms. */
  retryDelayMs?: number;
  maxPacketBytes?: number;
}

/**
 * Connects to a phone's media listener and resolves on the first decoded packet. A refused connection, or one that
 * closes before any packet (the listener is still binding, or a port forward has nothing behind it yet), is retried
 * until `firstPacketTimeoutMs` runs out.
 */
export async function connectMediaTcpStream(options: MediaTcpStreamOptions): Promise<MediaTcpStream> {
  const windowMs = options.firstPacketTimeoutMs ?? 5000;
  const retryMs = options.retryDelayMs ?? 300;
  const deadline = Date.now() + windowMs;
  let last: unknown;
  for (;;) {
    if (options.signal?.aborted) throw new MediaStreamError(`connecting to ${options.host}:${options.port} was cancelled`);
    const budget = deadline - Date.now();
    if (budget <= 0) {
      const why = last instanceof Error ? `: ${last.message}` : "";
      throw new MediaStreamError(`no media from ${options.host}:${options.port} within ${windowMs} ms${why}`);
    }
    try {
      return await attemptMediaStream(options, budget);
    } catch (err) {
      last = err;
    }
    const wait = Math.min(retryMs, deadline - Date.now());
    if (wait > 0) await delay(wait, undefined, { signal: options.signal }).catch(() => undefined);
  }
}

function attemptMediaStream(options: MediaTcpStreamOptions, budgetMs: number): Promise<MediaTcpStream> {
  return new Promise((resolve, reject) => {
    const decoder = new MediaPacketDecoder(options.maxPacketBytes);
    const socket = connect({ host: options.host, port: options.port });
    let streaming = false;
    let stopped: "closed" | "aborted" | undefined;
    let failure: Error | undefined;
    let settleEnd!: (end: MediaStreamEnd) => void;
    const ended = new Promise<MediaStreamEnd>((done) => (settleEnd = done));
    const handle: MediaTcpStream = {
      ended,
      close() {
        stopped = "closed";
        socket.destroy();
      },
      pause() {
        socket.pause();
      },
      resume() {
        socket.resume();
      },
    };
    const onAbort = () => {
      stopped ??= "aborted";
      socket.destroy();
    };
    const timer = setTimeout(() => socket.destroy(new MediaStreamError(`no media within ${budgetMs} ms`)), budgetMs);
    socket.setNoDelay(true);
    socket.on("data", (chunk: Buffer) => {
      try {
        for (const packet of decoder.push(chunk)) {
          if (!streaming) {
            streaming = true;
            clearTimeout(timer);
            resolve(handle);
          }
          options.onPacket(packet);
        }
      } catch (err) {
        socket.destroy(err instanceof Error ? err : new Error(String(err)));
      }
    });
    socket.on("error", (err) => {
      failure ??= err;
    });
    socket.on("close", () => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      if (!streaming) {
        const aborted = stopped === "aborted";
        reject(failure ?? new MediaStreamError(aborted ? "cancelled" : "closed before any media arrived"));
        settleEnd({ reason: aborted ? "aborted" : "error", ...(failure ? { error: failure } : {}) });
        return;
      }
      if (stopped) settleEnd({ reason: stopped });
      else if (failure) settleEnd({ reason: "error", error: failure });
      else settleEnd({ reason: "ended" });
    });
    if (options.signal?.aborted) onAbort();
    else options.signal?.addEventListener("abort", onAbort, { once: true });
  });
}
