
export interface MeteredReply { ok: boolean; status: number; headers: Headers; text: string | null; json: unknown }

const inFlight = new WeakMap<object, Set<Promise<void>>>();
const forwards = new WeakMap<object, object>();

export function meteredVia<T extends object>(sink: T, to: object): T {
  forwards.set(sink, forwards.get(to) ?? to);
  return sink;
}

export async function meteredSettled(sink: object): Promise<void> {
  const pending = inFlight.get(forwards.get(sink) ?? sink);
  while (pending?.size) await Promise.all([...pending]);
}

export async function sendMetered(send: typeof globalThis.fetch, url: string, init: Omit<RequestInit, "signal">, attemptMs: number,
  signal: AbortSignal | undefined, sink: object | null | undefined, meter: (body: unknown) => void): Promise<MeteredReply> {
  signal?.throwIfAborted();
  const request = (async (): Promise<MeteredReply> => {
    const r = await send(url, { ...init, signal: AbortSignal.timeout(attemptMs) });
    const text = await r.text().catch(() => null);
    let json: unknown = null;
    try { json = text === null ? null : JSON.parse(text); } catch { json = null; }
    if (json !== null) meter(json);
    return { ok: r.ok, status: r.status, headers: r.headers, text, json };
  })();
  return meteredWait(request, signal, sink);
}

export function meteredWait<T>(request: Promise<T>, signal: AbortSignal | undefined, sink: object | null | undefined): Promise<T> {
  if (sink) {
    const key = forwards.get(sink) ?? sink;
    let pending = inFlight.get(key);
    if (!pending) inFlight.set(key, (pending = new Set()));
    const done = request.then(() => {}, () => {});
    pending.add(done);
    void done.then(() => pending.delete(done));
  }
  if (!signal) return request;
  request.catch(() => {});
  return new Promise<T>((resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    request.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}
