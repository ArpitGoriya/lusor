import {
  loadQuickJSWasm,
  serveCodemodeRemote,
  type CodemodeRemoteMessage,
  type CodemodeRemoteReply,
} from "@earendil-works/pi-codemode";
import { encodeFrame, FrameReader, parseHostFrame, type CallFrame, type RunnerFrame } from "./frames.js";

const RUNNER_MAX_QUEUED_CALLS = 16;
const RUNNER_MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const RUNNER_MAX_HOST_FRAME_BYTES = 512 * 1024;

type Pending = { frame: CallFrame; resolve: (reply: CodemodeRemoteReply) => void };

export function serveRunner(input: AsyncIterable<Buffer>, output: NodeJS.WritableStream): Promise<void> {
  const write = (frame: RunnerFrame) => new Promise<void>((resolve) => {
    output.write(encodeFrame(frame), () => resolve());
  });
  let ended = false;
  let terminalSent = false;
  let stopReason: string | null = null;
  let onCall = null as Pending | null;
  const queued: Pending[] = [];

  const pump = () => {
    if (ended || onCall || queued.length === 0) return;
    onCall = queued.shift()!;
    void write(onCall.frame);
  };
  const stopAll = () => {
    ended = true;
    for (const p of [onCall, ...queued.splice(0)]) p?.resolve({ type: "stop" });
    onCall = null;
  };

  const exchange = (messages: CodemodeRemoteMessage[]): Promise<CodemodeRemoteReply> => {
    const message = messages.find((m) => m.type === "call" || m.type === "done" || m.type === "crash" || m.type === "failure");
    if (!message || ended) return Promise.resolve(ended ? { type: "stop" } : null);
    if (message.type !== "call") {
      terminalSent = true;
      return write(message as RunnerFrame).then(() => null);
    }
    return new Promise((resolve) => {
      if (queued.length >= RUNNER_MAX_QUEUED_CALLS) {
        stopReason ??= `the script had more than ${RUNNER_MAX_QUEUED_CALLS} device calls waiting at once and was stopped; await each call`;
        stopAll();
        resolve({ type: "stop" });
        return;
      }
      queued.push({ frame: message, resolve });
      pump();
    });
  };

  return (async () => {
    const reader = new FrameReader(RUNNER_MAX_HOST_FRAME_BYTES);
    const frames = (async function* () {
      for await (const chunk of input) {
        const read = reader.push(chunk);
        if ("error" in read) return;
        yield* read.frames;
      }
    })();
    const first = await frames.next();
    const start = first.done ? null : parseHostFrame(first.value);
    if (start?.type !== "start") {
      await write({ type: "failure", error: { kind: "sandbox", message: "the runner did not receive a start frame of this version" } });
      return;
    }
    void (async () => {
      for await (const raw of frames) {
        const frame = parseHostFrame(raw);
        if (frame?.type === "result" && onCall && frame.id === onCall.frame.id) {
          const answered = onCall;
          onCall = null;
          answered.resolve(frame);
          pump();
          continue;
        }
        break;
      }
      stopAll();
    })();
    await serveCodemodeRemote(start.request, exchange, {
      wasm: loadQuickJSWasm(),
      maxMemoryLimitBytes: RUNNER_MAX_MEMORY_BYTES,
    });
    if (!terminalSent && stopReason) await write({ type: "failure", error: { kind: "sandbox", message: stopReason } });
  })();
}
