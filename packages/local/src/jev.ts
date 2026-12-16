
import { randomUUID } from "node:crypto";
import { judgeUsageCost, type JudgeUsageSink } from "./judge.js";
import { sendMetered, type MeteredReply } from "./metered.js";
import { judgeSettings } from "./judge-config.js";
import { isJevText, JevError, type JevAnswer, type JevImage, type JevQuestion, type JevText } from "./checker.js";

interface JevConfig { url: string; key: string; model: string; price: number; header: [string, string] | null }

const DEFAULT_MODEL = "jev-latest";
const ATTEMPT_MS = 15_000;

function jevConfig(): JevConfig | null {
  const base = process.env.LUSOR_JEV_BASE_URL?.trim();
  const key = process.env.LUSOR_JEV_API_KEY?.trim();
  if (!base || !key) return null;
  const listed = judgeSettings().prices[DEFAULT_MODEL]?.input ?? 0;
  const p = Number(process.env.LUSOR_JEV_PRICE_INPUT?.trim() || listed);
  const h = /^[ \t]*([A-Za-z0-9-]+):[ \t]*([\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?)[ \t]*$/.exec(process.env.LUSOR_JEV_HEADER ?? "");
  return { url: `${base.replace(/\/+$/u, "")}/systemone`, key, model: process.env.LUSOR_JEV_MODEL?.trim() || DEFAULT_MODEL,
    price: Number.isFinite(p) && p >= 0 ? p : listed, header: h ? [h[1]!, h[2]!] : null };
}

export function jevConfigProblem(): string | null {
  return jevConfig() ? null : "LUSOR_JEV_BASE_URL and LUSOR_JEV_API_KEY must be set on the agent service";
}

export async function jevAsk(purpose: string, images: JevImage[] | Record<string, JevImage> | JevText, questions: Record<string, JevQuestion>,
  opts: { signal?: AbortSignal; onUsage: JudgeUsageSink | null; logFields?: Record<string, unknown>; fetch?: typeof globalThis.fetch;
    mayDispatch?: () => boolean;
    partial?: boolean }): Promise<Record<string, JevAnswer>> {
  const c = jevConfig();
  if (!c) throw new JevError(`the screen checker is not configured (${jevConfigProblem()})`);
  const text = isJevText(images) ? images : null;
  const named: Record<string, JevImage> = text ? {} : Array.isArray(images) ? Object.fromEntries(images.map((im, i) => [String(i), im])) : (images as Record<string, JevImage>);
  const stamp = randomUUID();
  const refs = Object.fromEntries(Object.keys(named).map((k) => [k, `img-${k}-${stamp}`]));
  const state = text ? text.state : Array.isArray(images) ? (images.length > 1 ? Object.values(refs) : refs["0"]) : refs;
  const assets = Object.fromEntries(Object.entries(named).map(([k, im]) => [refs[k]!, { type: "image", format: im.mimeType.replace(/^image\//u, ""), data_base64: im.data }]));
  const body = JSON.stringify(text ? { model: c.model, state, questions } : { model: c.model, state, assets, questions });
  const headers: Record<string, string> = { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json", ...(c.header ? { [c.header[0]]: c.header[1] } : {}) };
  const send = opts.fetch ?? globalThis.fetch;
  const started = Date.now();
  const log = (fields: Record<string, unknown>) => console.log(`[jev] ${JSON.stringify({ jev: purpose, model: c.model, ...opts.logFields, ...fields })}`);
  let billed: Record<string, unknown> = {};
  const meter = (reply: unknown) => {
    const usage = (reply as { usage?: { input_tokens?: unknown } } | null)?.usage;
    const input = typeof usage?.input_tokens === "number" && usage.input_tokens > 0 ? usage.input_tokens : 0;
    if (!input) return;
    const cost = judgeUsageCost(c.model, { input, output: 0 }, { input: c.price, output: 0 });
    billed = { input_tokens: input, cost_usd: cost.total };
    try {
      opts.onUsage?.({ requestId: randomUUID(), purpose: `map_jev:${purpose.split(":")[0]}`, model: c.model, latencyMs: Date.now() - started,
        usage: { input, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: input, cost, ...({ provider: "jev", model: c.model } as object) } });
    } catch { billed.usage_sink_error = true; }
  };
  let res: Record<string, unknown> | null = null;
  for (let attempt = 1; attempt <= 2 && !res; attempt++) {
    if (opts.signal?.aborted) throw new JevError("stopped");
    if (opts.mayDispatch && !opts.mayDispatch()) { log({ ok: false, attempt, error: "dispatch_refused" }); throw new JevError(`the screen checker request was not sent (${purpose})`); }
    let r: MeteredReply;
    try {
      r = await sendMetered(send, c.url, { method: "POST", headers, body }, ATTEMPT_MS, opts.signal, opts.onUsage, meter);
    } catch (e) {
      if (opts.signal?.aborted) throw new JevError("stopped");
      log({ ok: false, attempt, error: e instanceof Error && e.name === "TimeoutError" ? "timeout" : "network" });
      if (attempt === 2) throw new JevError(`the screen checker could not be reached (${purpose})`);
      continue;
    }
    if (!r.ok) {
      const detail = (r.text ?? "").replace(/\s+/gu, " ").slice(0, 300);
      let requestId: string | null = null;
      r.headers.forEach((v, k) => { if (k.endsWith("request-id")) requestId = v; });
      log({ ok: false, attempt, error: `http_${r.status}`, request_id: requestId, detail, ...billed });
      throw new JevError(`the screen checker answered HTTP ${r.status} (${purpose})`);
    }
    if (!r.json || typeof r.json !== "object") throw new JevError(`the screen checker's answer could not be read (${purpose})`);
    res = r.json as Record<string, unknown>;
  }
  const latencyMs = Date.now() - started;
  const answers = (res!.answers ?? {}) as Record<string, JevAnswer>;
  const missing = Object.keys(questions).filter((k) => !answers[k] || typeof answers[k] !== "object");
  log({ ok: !missing.length, latency_ms: latencyMs, ...billed, answers: Object.fromEntries(Object.entries(answers).map(([k, a]) => [k, a?.noul ?? (a?.choice !== undefined && typeof a.confidence === "number" ? `${a.choice}@${a.confidence}` : a?.choice) ?? a?.confidence ?? null])) });
  if (missing.length && !opts.partial) throw new JevError(`the screen checker returned no answer for ${missing.join(", ")} (${purpose})`);
  return Object.fromEntries(Object.entries(answers).filter(([k]) => !missing.includes(k)));
}
