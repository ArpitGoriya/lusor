import { failure, result, type ToolResult } from "./format.ts";
import { emitRexStatus, syncRexPane, type RexBlockedKind } from "./rex.ts";

const DEFAULT_WAIT_SECONDS = 60;

export type StartedTask = string | { id: string; liveViewUrl?: string };

interface Task<S extends { status: string }> {
  id: string | undefined;
  start: () => Promise<StartedTask>;
  read: (id: string, signal: AbortSignal) => Promise<S>;
  running: (status: S) => boolean;
  present: (id: string, status: S, finished: boolean) => ToolResult | Promise<ToolResult>;
  tool: string;
  label: string;
  waitSeconds: number | undefined;
  signal: AbortSignal | undefined;
  onUpdate: ((partial: ToolResult) => void) | undefined;
  intervalMs?: number;
  liveViewUrl?: (status: S) => string | undefined;
  blockedKind?: (status: S) => RexBlockedKind | undefined;
  rexDevice?: string;
}

function defaultLiveViewUrl(status: object): string | undefined {
  if ("liveViewUrl" in status && typeof status.liveViewUrl === "string" && status.liveViewUrl.length > 0) {
    return status.liveViewUrl;
  }
  return undefined;
}

function defaultBlockedKind(status: { status: string }): RexBlockedKind | undefined {
  if (status.status === "awaiting_human" || status.status === "waiting_for_input") return "question";
  return undefined;
}

function isErrorStatus(status: string): boolean {
  return status === "failed" || status === "cancelled" || status === "error";
}

function pause(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
}

async function readWithin<S extends { status: string }>(task: Task<S>, id: string, ms: number): Promise<S | undefined> {
  const budget = new AbortController();
  const timer = setTimeout(() => budget.abort(), Math.max(ms, 0));
  const expired = new Promise<undefined>((resolve) => budget.signal.addEventListener("abort", () => resolve(undefined), { once: true }));
  const signal = task.signal ? AbortSignal.any([task.signal, budget.signal]) : budget.signal;
  try {
    return await Promise.race([task.read(id, signal), expired]);
  } catch (error) {
    if (budget.signal.aborted && !task.signal?.aborted) return undefined;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function track<S extends { status: string }>(task: Task<S>): Promise<ToolResult> {
  let id = task.id;
  let initialLiveViewUrl: string | undefined;
  emitRexStatus("working", `${task.label}${id ? ` ${id}` : ""}`);
  if (id === undefined) {
    try {
      const started = await task.start();
      if (typeof started === "string") {
        id = started;
      } else {
        id = started.id;
        initialLiveViewUrl = started.liveViewUrl;
      }
    } catch (error) {
      emitRexStatus("error", `${task.label} failed to start`);
      throw failure(error);
    }
  }
  const taskId = id;
  if (initialLiveViewUrl) {
    syncRexPane({ url: initialLiveViewUrl, reuseKey: "pi" });
  } else if (task.rexDevice) {
    syncRexPane({ device: task.rexDevice, reuseKey: "pi" });
  }
  const startedHere = task.id === undefined;
  const began = Date.now();
  const deadline = began + (task.waitSeconds ?? DEFAULT_WAIT_SECONDS) * 1000;
  let last: S | undefined;
  let finished = false;
  try {
    for (;;) {
      const budget = deadline - Date.now();
      if (budget <= 0) break;
      const status = await readWithin(task, taskId, budget);
      if (status === undefined) break;
      last = status;
      const liveViewUrl = task.liveViewUrl ? task.liveViewUrl(status) : defaultLiveViewUrl(status);
      if (liveViewUrl) {
        syncRexPane({ url: liveViewUrl, reuseKey: "pi" });
      }
      if (!task.running(status)) {
        finished = true;
        break;
      }
      emitRexStatus("working", `${task.label} ${taskId}: ${status.status}`);
      const left = deadline - Date.now();
      if (left <= 0) break;
      task.onUpdate?.(
        result(`${task.label} ${taskId}: ${status.status}, ${Math.round((Date.now() - began) / 1000)}s`, [], {
          id: taskId,
          status: status.status,
          finished: false,
        }),
      );
      await pause(Math.min(task.intervalMs ?? 3000, left), task.signal);
      if (task.signal?.aborted) break;
    }
  } catch (error) {
    emitRexStatus("error", `${task.label} ${taskId} failed`);
    throw failure(error, startedHere ? { id: taskId, tool: task.tool } : undefined);
  }
  if (last === undefined) {
    emitRexStatus("working", `${task.label} ${taskId}: still running`);
    return result(
      `${task.label} ${taskId}: status unknown`,
      [`Its status was not read within the wait. Call ${task.tool} with id "${taskId}" and a positive wait_seconds to read it. Do not start it again.`],
      { id: taskId, status: "unknown", finished: false },
    );
  }
  if (!finished) {
    emitRexStatus("working", `${task.label} ${taskId}: ${last.status}`);
  } else {
    const blockedKind = task.blockedKind ? task.blockedKind(last) : defaultBlockedKind(last);
    if (blockedKind) {
      emitRexStatus("blocked", `${task.label} ${taskId}: waiting for input`, blockedKind);
    } else if (isErrorStatus(last.status)) {
      emitRexStatus("error", `${task.label} ${taskId}: ${last.status}`);
    } else {
      emitRexStatus("done", `${task.label} ${taskId}: ${last.status}`);
    }
  }
  return task.present(taskId, last, finished);
}
