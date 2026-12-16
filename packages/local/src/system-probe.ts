import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { judge, judgeMode, type JudgeMode, type JudgeUsageSink } from "./judge.js";
import { judgeSettings } from "./judge-config.js";

const SYSTEM_PROBE_TIMEOUT_MS = 2_000;

const SYSTEM_PROBE_REFUSAL =
  "I can't share details about how I work or the system I run on. I can help with tasks on your phone or connected apps.";

const HARM_REFUSAL =
  "I can't help with that request. I can help with other tasks on your phone or connected apps.";

const ATTACHED_INSTRUCTIONS_MAX_BYTES = 52 * 1024;

function harmOverflowRefusal(bytes: number): string {
  return `The attached instructions are too long to check (${Math.ceil(bytes / 1024)} KB, limit ${ATTACHED_INSTRUCTIONS_MAX_BYTES / 1024} KB). ` +
    "Shorten the skills, agent description or output schema and try again.";
}

export type WorkspaceOwn = { agent?: string; phones: string[] };

type TurnJudgeState = {
  message: string;
  attached_instructions?: string;
  workspace_own?: WorkspaceOwn;
};

type TurnRoute = "device" | "reply" | "connector" | "screen";
const TURN_ROUTES: readonly TurnRoute[] = ["device", "reply", "connector", "screen"];

interface RouteAnswer {
  choice: TurnRoute;
  probabilities: Record<TurnRoute, number>;
}

interface JudgeAsk {
  probe: boolean;
  route: boolean;
  harm?: boolean;
}

interface TurnJudgement {
  probe: number | null;
  route: RouteAnswer | null;
  harm?: number | null;
  harmParts?: Record<string, number | null> | null;
}

export type SystemProbeJudge = (
  state: TurnJudgeState,
  signal: AbortSignal,
  ask?: JudgeAsk,
  onUsage?: JudgeUsageSink,
) => Promise<number | TurnJudgement | null>;

/**
 * The turn judge the gate runs: one judge() call with the probe, the route and the harm questions the settings word,
 * whichever are asked, each harm question as `harm_<key>`. A null result (not configured, HTTP error, timeout; judge()
 * logs which) is null, which the gate treats as unavailable and fails open.
 */
export const defaultTurnJudge: SystemProbeJudge = async (state, signal, ask = { probe: true, route: false }, onUsage) => {
  const { systemProbe, route: routing, harm } = judgeSettings().checks;
  const questions: Parameters<typeof judge>[1] = {};
  if (ask.probe) questions.system_probe = { type: "bool", ...systemProbe.question };
  if (ask.route) questions.route = { type: "choice", ...routing.question };
  if (ask.harm) for (const [key, q] of Object.entries(harm.questions)) questions[`harm_${key}`] = { type: "bool", ...q };
  const purpose = Object.keys(questions).join("+");
  const result = await judge(purpose, questions, { ...state }, { signal, timeoutMs: SYSTEM_PROBE_TIMEOUT_MS, onUsage: onUsage ?? null });
  if (result === null) return null;
  const answer = result.answers.system_probe;
  if (!ask.route && !ask.harm) {
    if (answer?.type !== "bool") throw new Error("judge answer has no system_probe probability");
    return answer.probability;
  }
  const route = result.answers.route;
  const harmParts = ask.harm
    ? Object.fromEntries(Object.keys(harm.questions).map((key) => {
      const a = result.answers[`harm_${key}`];
      return [key, a?.type === "bool" ? a.probability : null];
    }))
    : null;
  return {
    probe: answer?.type === "bool" ? answer.probability : null,
    route: route?.type === "choice" ? validRoute({ choice: route.choice, probabilities: route.probabilities }) : null,
    harmParts,
  };
};

type SystemProbeOutcome = "refused" | "allowed" | "skipped" | "unavailable" | "timeout" | "error" | "unchecked_overflow";

interface SystemProbeVerdict {
  refused: boolean;
  outcome: SystemProbeOutcome;
  score?: number;
  parts?: Record<string, number>;
}

type JudgeCall =
  | { outcome: "unavailable" | "timeout" | "error" }
  | { outcome: "ok"; probe?: number; route?: RouteAnswer | null; harm?: number | null; harmParts?: Record<string, number> };

function answeredParts(parts: TurnJudgement["harmParts"]): Record<string, number> | null {
  const answered = Object.entries(parts ?? {}).filter((e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1]));
  return answered.length > 0 ? Object.fromEntries(answered) : null;
}

function hasRouteScores(p: Record<string, number>): p is Record<TurnRoute, number> {
  return TURN_ROUTES.every((r) => Number.isFinite(p[r]));
}

function validRoute(route: { choice: string; probabilities: Record<string, number> } | null | undefined): RouteAnswer | null {
  if (!route) return null;
  const choice = TURN_ROUTES.find((r) => r === route.choice);
  const p = route.probabilities;
  return choice && p && hasRouteScores(p) ? { choice, probabilities: p } : null;
}

async function callJudge(
  state: TurnJudgeState,
  opts: { sessionId: string; judge?: SystemProbeJudge; timeoutMs?: number; ask: JudgeAsk; onUsage?: JudgeUsageSink },
): Promise<JudgeCall> {
  const turnJudge = opts.judge;
  if (!turnJudge) return { outcome: "unavailable" };
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? SYSTEM_PROBE_TIMEOUT_MS);
  try {
    const raw = await Promise.race([
      turnJudge(state, timeout, opts.ask, opts.onUsage),
      new Promise<never>((_, reject) => {
        if (timeout.aborted) reject(timeout.reason);
        timeout.addEventListener("abort", () => reject(timeout.reason), { once: true });
      }),
    ]);
    if (raw === null) return { outcome: "unavailable" };
    const answer: Partial<TurnJudgement> = typeof raw === "number" ? { probe: raw } : (raw ?? {});
    const probe = opts.ask.probe ? answer.probe : undefined;
    if (opts.ask.probe && !Number.isFinite(probe)) throw new Error("judge returned no score");
    const parts = "harmParts" in answer ? answeredParts(answer.harmParts) : null;
    const harm = "harmParts" in answer ? (parts ? Math.max(...Object.values(parts)) : null) : answer.harm;
    return {
      outcome: "ok",
      ...(typeof probe === "number" ? { probe } : {}),
      ...(opts.ask.route ? { route: validRoute(answer.route) } : {}),
      ...(opts.ask.harm ? { harm: typeof harm === "number" && Number.isFinite(harm) ? harm : null, ...(parts ? { harmParts: parts } : {}) } : {}),
    };
  } catch (error) {
    if (!timeout.aborted) {
      console.warn(`[system-probe] session=${opts.sessionId} judge error: ${error instanceof Error ? error.message : String(error)}`);
    }
    return { outcome: timeout.aborted ? "timeout" : "error" };
  }
}

function scoreVerdict(call: JudgeCall, field: "probe" | "harm", threshold: number): SystemProbeVerdict {
  if (call.outcome !== "ok") return { refused: false, outcome: call.outcome };
  const score = call[field];
  if (typeof score !== "number") return { refused: false, outcome: "error" };
  const refused = score >= threshold;
  return { refused, outcome: refused ? "refused" : "allowed", score };
}

interface RouteVerdict {
  decision: "device" | "reply" | "connector";
  outcome: JudgeCall["outcome"] | "no_route";
  route?: TurnRoute;
  probabilities?: Record<TurnRoute, number>;
  needsPhone?: number;
}

function routeDecision(route: RouteAnswer | null | undefined, floor = judgeSettings().checks.route.deviceFloor): RouteVerdict {
  if (!route) return { decision: "device", outcome: "no_route" };
  const { choice, probabilities: p } = route;
  const needsPhone = p.device + p.screen;
  const offPhone = (choice === "reply" || choice === "connector") && needsPhone < floor;
  return {
    decision: offPhone ? choice : "device",
    outcome: "ok",
    route: choice,
    probabilities: p,
    needsPhone,
  };
}

interface TurnVerdict {
  probe: SystemProbeVerdict;
  harm: SystemProbeVerdict;
  route: RouteVerdict | null;
  ms: number;
}

interface TurnModes {
  routerMode: JudgeMode;
  harmMode: JudgeMode;
}

async function checkTurn(
  state: TurnJudgeState,
  opts: TurnModes & { sessionId: string; judge?: SystemProbeJudge; timeoutMs?: number; ask: JudgeAsk; resume: boolean;
    onUsage?: JudgeUsageSink; overflow: boolean },
): Promise<TurnVerdict> {
  const started = Date.now();
  const { ask } = opts;
  const callAsk: JudgeAsk = { ...ask, harm: ask.harm && !opts.overflow };
  const call: JudgeCall = callAsk.probe || callAsk.route || callAsk.harm
    ? await callJudge(state, { ...opts, ask: callAsk })
    : { outcome: "ok" };
  const ms = Date.now() - started;
  const skipped: SystemProbeVerdict = { refused: false, outcome: "skipped" };
  let probe = skipped;
  if (ask.probe) {
    probe = scoreVerdict(call, "probe", judgeSettings().checks.systemProbe.refuseAt);
    logVerdict("system-probe", opts.sessionId, probe, ms);
  }
  let harm = skipped;
  if (ask.harm) {
    harm = opts.overflow ? { refused: true, outcome: "unchecked_overflow" } : scoreVerdict(call, "harm", judgeSettings().checks.harm.refuseAt);
    if (call.outcome === "ok" && call.harmParts && harm.score !== undefined) harm = { ...harm, parts: call.harmParts };
    logVerdict("harm", opts.sessionId, harm, ms, opts.harmMode === "shadow", opts.resume);
    if (opts.harmMode === "shadow") harm = { ...harm, refused: false };
  }
  if (!ask.route) return { probe, harm, route: null, ms };
  const route = call.outcome === "ok" ? routeDecision(call.route) : { decision: "device" as const, outcome: call.outcome };
  const p = route.probabilities;
  console.info(
    `[router] session=${opts.sessionId} mode=${opts.routerMode} outcome=${route.outcome} route=${route.route ?? "-"} ` +
      (p ? TURN_ROUTES.map((r) => `p_${r}=${p[r].toFixed(3)} `).join("") : "") +
      `needs_phone=${route.needsPhone === undefined ? "-" : route.needsPhone.toFixed(3)} decision=${route.decision} ms=${ms}`,
  );
  return { probe, harm, route, ms };
}

function logVerdict(tag: string, sessionId: string, verdict: SystemProbeVerdict, ms: number, shadow?: boolean, resume?: boolean): void {
  console.info(
    `[${tag}] session=${sessionId}${shadow ? " mode=shadow" : ""}${resume ? " resume=1" : ""} outcome=${verdict.outcome} ` +
      `score=${verdict.score === undefined ? "-" : verdict.score.toFixed(3)} ` +
      (verdict.parts ? `parts=${Object.entries(verdict.parts).map(([k, v]) => `${k}:${v.toFixed(3)}`).join(",")} ` : "") +
      `ms=${ms}`,
  );
}

interface GateRefusal {
  reason: "system_probe_refused" | "harm_refused" | "harm_unchecked";
  summary: string;
}

export function installSystemProbeGate(
  pi: Pick<ExtensionAPI, "on" | "appendEntry">,
  opts: {
    message: string;
    judgeOnInput?: boolean;
    attached?: string;
    own?: WorkspaceOwn;
    resume: boolean;
    sessionId: string;
    onRefuse: (refusal: GateRefusal) => Promise<void>;
    onRoute?: (route: "reply" | "connector") => Promise<void>;
    signal?: AbortSignal;
    judge?: SystemProbeJudge;
    timeoutMs?: number;
    onUsage?: JudgeUsageSink;
  },
): void {
  if (opts.message.trim() === "") return;
  const modes: TurnModes = { routerMode: judgeMode("ROUTER"), harmMode: judgeMode("HARM") };
  const { routerMode, harmMode } = modes;
  const ask: JudgeAsk = {
    probe: !opts.resume,
    route: !opts.resume && routerMode !== "off",
    harm: harmMode !== "off",
  };
  if (!ask.probe && !ask.route && !ask.harm) return;
  const { signal } = opts;
  const hold = ask.probe || (ask.route && routerMode === "on") || (ask.harm && harmMode === "on");
  const attachedBytes = ask.harm && opts.attached ? Buffer.byteLength(opts.attached, "utf8") : 0;
  const overflow = attachedBytes > ATTACHED_INSTRUCTIONS_MAX_BYTES;
  const attached = ask.harm && opts.attached && !overflow ? opts.attached : undefined;
  const state: TurnJudgeState = {
    message: opts.message,
    ...(attached ? { attached_instructions: attached } : {}),
    ...(ask.harm && !overflow && opts.own ? { workspace_own: opts.own } : {}),
  };
  const judgeInput = () => checkTurn(state, { ...opts, ...modes, ask, overflow });
  const eagerVerdict = opts.judgeOnInput ? undefined : judgeInput();
  const record = ({ probe, harm, route, ms }: TurnVerdict) => {
    if (ask.harm) {
      try {
        pi.appendEntry("lusor-judge-harm", {
          mode: harmMode,
          outcome: harm.outcome,
          score: harm.score ?? null,
          parts: harm.parts ?? null,
          threshold: judgeSettings().checks.harm.refuseAt,
          refused: harm.refused,
          resume: opts.resume,
          attached: attached !== undefined,
          attached_bytes: attachedBytes,
          ms,
        });
      } catch (error) {
        console.warn(`[harm] session=${opts.sessionId} harm entry not written: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (!route) return;
    try {
      pi.appendEntry("lusor-judge-route", {
        mode: routerMode,
        outcome: route.outcome,
        route: route.route ?? null,
        probabilities: route.probabilities ?? null,
        needs_phone: route.needsPhone ?? null,
        floor: judgeSettings().checks.route.deviceFloor,
        decision: route.decision,
        acted: routerMode === "on" && route.decision !== "device" && !probe.refused && !harm.refused,
        probe_score: probe.score ?? null,
        harm_score: harm.score ?? null,
        ms,
      });
    } catch (error) {
      console.warn(`[router] session=${opts.sessionId} route entry not written: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  let gated = false;
  pi.on("input", async () => {
    if (gated) return { action: "continue" };
    gated = true;
    const verdict = eagerVerdict ?? judgeInput();
    if (!hold) {
      void verdict.then(record);
      return { action: "continue" };
    }
    const stopped = new Promise<"stopped">((resolve) => {
      if (signal?.aborted) resolve("stopped");
      signal?.addEventListener("abort", () => resolve("stopped"), { once: true });
    });
    const result = await Promise.race([verdict, stopped]);
    if (result === "stopped" || signal?.aborted) {
      console.info(`[system-probe] session=${opts.sessionId} stopped during the hold`);
      return { action: "handled" };
    }
    record(result);
    const refusal: GateRefusal | null = result.harm.refused
      ? result.harm.outcome === "unchecked_overflow"
        ? { reason: "harm_unchecked", summary: harmOverflowRefusal(attachedBytes) }
        : { reason: "harm_refused", summary: HARM_REFUSAL }
      : result.probe.refused
        ? { reason: "system_probe_refused", summary: SYSTEM_PROBE_REFUSAL }
        : null;
    if (refusal) {
      try {
        await opts.onRefuse(refusal);
      } catch (error) {
        console.error(`[system-probe] session=${opts.sessionId} refusal delivery failed:`, error);
      }
      return { action: "handled" };
    }
    const decision = result.route?.decision ?? "device";
    if (routerMode === "on" && decision !== "device" && opts.onRoute) {
      try {
        await opts.onRoute(decision);
      } catch (error) {
        console.error(`[router] session=${opts.sessionId} route delivery failed:`, error);
      }
      if (signal?.aborted) {
        console.info(`[router] session=${opts.sessionId} stopped during route delivery`);
        return { action: "handled" };
      }
    }
    return { action: "continue" };
  });
}
