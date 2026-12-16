export interface CompletionSendOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

/** Delivers a run's final result to whoever started it. `controlUrl` and `id` are the run's `control_url` and `completion_id`. */
export interface CompletionTransport {
  resolve(controlUrl: string, id: string, payload: unknown, opts?: CompletionSendOptions): Promise<void>;
  reject(controlUrl: string, id: string, reason: string, opts?: CompletionSendOptions): Promise<void>;
}

const unregisteredTransport: CompletionTransport = {
  resolve: async () => { throw new Error("no completion transport registered"); },
  reject: async () => { throw new Error("no completion transport registered"); },
};

let transport: CompletionTransport = unregisteredTransport;

export function registerCompletionTransport(next: CompletionTransport): void {
  transport = next;
}

export function completionTransport(): CompletionTransport {
  return transport;
}

export type CompletionOutcome =
  | { status: "resolved"; payload: unknown }
  | { status: "rejected"; reason: string };

/** Holds results in memory for in-process runs; `wait(id)` settles once the run resolves or rejects `id`. */
export function createInMemoryCompletionTransport(): CompletionTransport & { wait(id: string): Promise<CompletionOutcome> } {
  const settled = new Map<string, CompletionOutcome>();
  const waiters = new Map<string, (outcome: CompletionOutcome) => void>();
  const settle = (id: string, outcome: CompletionOutcome) => {
    if (settled.has(id)) return;
    settled.set(id, outcome);
    waiters.get(id)?.(outcome);
    waiters.delete(id);
  };
  return {
    resolve: async (_controlUrl, id, payload) => settle(id, { status: "resolved", payload }),
    reject: async (_controlUrl, id, reason) => settle(id, { status: "rejected", reason }),
    wait: (id) => {
      const done = settled.get(id);
      return done ? Promise.resolve(done) : new Promise((resolve) => waiters.set(id, resolve));
    },
  };
}
