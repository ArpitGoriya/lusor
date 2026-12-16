import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { RunnerTimeMs } from "../../interact-code.js";
import type { DirectAction } from "../../interact-direct.js";
import type { TableKind } from "@lusor/local/result-table";
import { completionTransport } from "../../completion.js";

export const HARD_MAX_RECORDING_SECONDS = 24 * 60 * 60;

type AwakeableOutcome = "resolved" | "rejected";
const awakeableOutcomes = new Map<string, AwakeableOutcome>();

export const scrapeRunners = new Map<string, (signal?: AbortSignal) => Promise<void>>();

export function getScrapeRunner(sessionId: string): ((signal?: AbortSignal) => Promise<void>) | null {
  return scrapeRunners.get(sessionId) ?? null;
}

type InteractRunner = (code: string, session: AgentSession, signal?: AbortSignal, phases?: Record<string, number>) => Promise<RunnerTimeMs>;
export const interactRunners = new Map<string, InteractRunner>();

export function getInteractRunner(sessionId: string): InteractRunner | null {
  return interactRunners.get(sessionId) ?? null;
}

type DirectRunner = (
  actions: DirectAction[], single: boolean, signal?: AbortSignal, phases?: Record<string, number>,
) => Promise<void>;
export const directRunners = new Map<string, DirectRunner>();

export function getDirectRunner(sessionId: string): DirectRunner | null {
  return directRunners.get(sessionId) ?? null;
}

type AddressOpener = (url: string, signal?: AbortSignal) => Promise<boolean>;
export const addressOpeners = new Map<string, AddressOpener>();

export function getAddressOpener(sessionId: string): AddressOpener | null {
  return addressOpeners.get(sessionId) ?? null;
}

export function forgetMechanicalRunners(sessionId: string): void {
  scrapeRunners.delete(sessionId);
  interactRunners.delete(sessionId);
  directRunners.delete(sessionId);
  addressOpeners.delete(sessionId);
  partialOutputs.delete(sessionId);
}

export interface PartialOutput {
  rows: Array<Record<string, unknown>>;
  columns: string[];
  labels: string[];
  kind: TableKind;
  title: string | null;
  summary: string;
}
export const partialOutputs = new Map<string, (cause: string | undefined) => PartialOutput | null>();

export function takePartialOutput(sessionId: string, cause: string | undefined): PartialOutput | null {
  const build = partialOutputs.get(sessionId);
  partialOutputs.delete(sessionId);
  return build ? build(cause) : null;
}

export function getAwakeableOutcome(awakeableId: string): AwakeableOutcome | undefined {
  return awakeableOutcomes.get(awakeableId);
}

export function noteAwakeableOutcome(awakeableId: string, outcome: AwakeableOutcome): void {
  awakeableOutcomes.set(awakeableId, outcome);
}

export interface PendingFailure {
  message: string;
  failureClass: string;
  result?: unknown;
  partial?: PartialOutput | null;
}
const pendingFailures = new Map<string, PendingFailure>();

export function getPendingFailure(awakeableId: string): PendingFailure | undefined {
  return pendingFailures.get(awakeableId);
}

export function notePendingFailure(awakeableId: string, failure: PendingFailure): void {
  pendingFailures.set(awakeableId, failure);
}

const LIVE_RECORDING_RESERVATION_REASONS: ReadonlySet<string> = new Set(["reserved", "park_pending", "park_reserved"]);

export function recordingFinalized(stopReason: string | null): stopReason is string {
  return stopReason !== null && !LIVE_RECORDING_RESERVATION_REASONS.has(stopReason);
}

export function clearAwakeableOutcome(awakeableId: string): void {
  awakeableOutcomes.delete(awakeableId);
  pendingFailures.delete(awakeableId);
}

export const appMapFlushes = new Map<string, () => Promise<void>>();

export async function flushAppMap(sessionId: string): Promise<void> {
  const flush = appMapFlushes.get(sessionId);
  if (!flush) return;
  appMapFlushes.delete(sessionId);
  await flush();
}

export async function resolveAwakeableRaw(
  ingressUrl: string,
  awakeableId: string,
  payload: unknown,
  opts?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<void> {
  await completionTransport().resolve(ingressUrl, awakeableId, payload, opts);
  noteAwakeableOutcome(awakeableId, "resolved");
}

export async function resolveCompletionWithRetry(
  ingressUrl: string,
  awakeableId: string,
  payload: unknown,
  opts?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<boolean> {
  const signal = opts?.signal;
  for (const delayMs of [0, 1_000, 3_000]) {
    if (delayMs > 0) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, delayMs);
        signal?.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
      });
    }
    if (signal?.aborted) return false;
    try {
      await resolveAwakeableRaw(ingressUrl, awakeableId, payload, opts);
      return true;
    } catch (e) {
      if (signal?.aborted) return false;
      console.error("[mobile-use] Failure completion POST failed:", e);
    }
  }
  return false;
}

export async function rejectAwakeableRaw(ingressUrl: string, awakeableId: string, reason: string): Promise<void> {
  await completionTransport().reject(ingressUrl, awakeableId, reason);
  noteAwakeableOutcome(awakeableId, "rejected");
}
