import type { CodemodeError, CodemodeRemoteRequest } from "@earendil-works/pi-codemode";
import type { HostToWorkerMessage, WorkerToHostMessage } from "@earendil-works/pi-codemode/portable";

export const FRAME_VERSION = 1;

export type StartFrame = { type: "start"; v: typeof FRAME_VERSION; request: CodemodeRemoteRequest };
export type ResultFrame = HostToWorkerMessage;
export type StopFrame = { type: "stop" };
export type HostFrame = StartFrame | ResultFrame | StopFrame;

export type CallFrame = Extract<WorkerToHostMessage, { type: "call" }>;
export type TerminalFrame =
  | Extract<WorkerToHostMessage, { type: "done" | "crash" }>
  | { type: "failure"; error: CodemodeError };
export type RunnerFrame = CallFrame | TerminalFrame;

export function encodeFrame(frame: HostFrame | RunnerFrame): Buffer {
  const body = Buffer.from(JSON.stringify(frame), "utf8");
  const header = Buffer.alloc(4);
  header.writeUInt32BE(body.length, 0);
  return Buffer.concat([header, body]);
}

export type FrameError = "frame_too_large" | "malformed_frame";

export class FrameReader {
  private buffered: Buffer = Buffer.alloc(0);
  constructor(private readonly maxBytes: number) {}

  push(chunk: Buffer): { frames: unknown[] } | { error: FrameError } {
    this.buffered = this.buffered.length === 0 ? chunk : Buffer.concat([this.buffered, chunk]);
    const frames: unknown[] = [];
    while (this.buffered.length >= 4) {
      const length = this.buffered.readUInt32BE(0);
      if (length > this.maxBytes) return { error: "frame_too_large" };
      if (this.buffered.length < 4 + length) break;
      const body = this.buffered.subarray(4, 4 + length);
      this.buffered = this.buffered.subarray(4 + length);
      try {
        frames.push(JSON.parse(body.toString("utf8")));
      } catch {
        return { error: "malformed_frame" };
      }
    }
    return { frames };
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const optionalString = (v: unknown): v is string | undefined => v === undefined || typeof v === "string";
const ERROR_KINDS = new Set<CodemodeError["kind"]>(["script", "timeout", "aborted", "sandbox"]);

export function parseRunnerFrame(raw: unknown): RunnerFrame | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case "call":
      if (!Number.isSafeInteger(raw.id) || (raw.target !== "tool" && raw.target !== "global")
        || typeof raw.name !== "string" || !optionalString(raw.args)) return null;
      return { type: "call", id: raw.id as number, target: raw.target, name: raw.name, args: raw.args };
    case "done":
      if (raw.ok === true && optionalString(raw.value) && typeof raw.writes === "string") {
        return { type: "done", ok: true, value: raw.value, writes: raw.writes };
      }
      if (raw.ok === false && typeof raw.error === "string") return { type: "done", ok: false, error: raw.error };
      return null;
    case "crash":
      return typeof raw.message === "string" ? { type: "crash", message: raw.message } : null;
    case "failure": {
      const error = raw.error;
      if (!isRecord(error) || !ERROR_KINDS.has(error.kind as CodemodeError["kind"]) || typeof error.message !== "string") return null;
      return { type: "failure", error: { kind: error.kind as CodemodeError["kind"], message: error.message } };
    }
    default:
      return null;
  }
}

export function parseHostFrame(raw: unknown): HostFrame | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case "start": {
      const request = raw.request;
      if (raw.v !== FRAME_VERSION || !isRecord(request) || !isRecord(request.data) || typeof request.data.code !== "string") return null;
      return { type: "start", v: FRAME_VERSION, request: request as unknown as CodemodeRemoteRequest };
    }
    case "result":
      if (!Number.isSafeInteger(raw.id) || typeof raw.ok !== "boolean" || !optionalString(raw.payload)) return null;
      return { type: "result", id: raw.id as number, ok: raw.ok, payload: raw.payload };
    case "stop":
      return { type: "stop" };
    default:
      return null;
  }
}
