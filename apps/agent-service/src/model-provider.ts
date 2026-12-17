import { ModelRuntime, type RetrySettings } from "@earendil-works/pi-coding-agent";
import { calculateCost, type AssistantMessage, type Model, type ModelThinkingLevel, type Usage } from "@earendil-works/pi-ai";
import type { RunConfig } from "./types.js";

/** The rate a run's model cost is charged at. */
export type TokenRate = "frontier" | "standard";

/** Why a request served on a workspace's own model key failed. */
export type ModelKeyFailure = "model_key_rejected" | "model_key_quota_exhausted" | "model_key_rate_limited"
  | "model_key_request_failed" | "model_key_provider_unavailable" | "model_key_destination_refused";

/** A workspace's own key for one model provider, resolved for one run and handed back to `createRuntime`. */
export interface CustomerKey {
  readonly provider: string;
}

/** Per-run hooks a model runtime calls for every physical model request. */
export interface RequestAudit {
  sessionId?: string;
  /** Called with each request's final message, its usage priced. */
  onRequestEnd?: (message: AssistantMessage) => void;
  /** Set only on a run with a credit cap: whether the cap is reached once `usd` more of this run's model cost is charged. */
  capReachedBy?: (usd: number) => boolean;
  /** Latched when the runtime refuses a capped run's uncached fallback, so later requests in the same run fail closed without sending another request. */
  capRefused?: boolean;
  /** Latched once the run stops at its spend limit, so no later request in the run leaves. */
  spendStopped?: boolean;
  /** Set when measured spend during an active multi-part compaction already reached the cap, so no further compaction request leaves before settlement. */
  compactionExhausted?: () => boolean;
  /** Optional session-entry-order tie-breaker when an assistant reply shares the latest compaction summary's millisecond. */
  isFreshSinceCompaction?: (message: AssistantMessage) => boolean;
}

/** The error a request ends with when the runtime did not send it because its reply would pass the run's credit cap. */
export const FALLBACK_OVER_CAP_ERROR = "Model fallback not sent: an uncached reply would pass this run's credit cap";

/** A run's spend so far against its caps, as `ModelProvider.balanceCapReached` reads it. */
export interface BalanceCheckInput {
  standardUsd: number;
  frontierUsd: number;
  standardCapUsd: number;
  frontierCapUsd: number;
  customerKeyUsd: number;
  byokFeeCapUsd: number | null;
  minutes: ReadonlyArray<{ secs: number; capSecs: number | null }>;
  capCredits: number | null;
}

export function modelRequestUsage(message: AssistantMessage) {
  return { provider: message.provider, model: message.model, usage: message.usage,
    stopReason: message.stopReason, timestamp: message.timestamp };
}

/**
 * Which models a run may use, how each one is served and priced, and the runtime its requests go through.
 * The runtime owns the request policy: deadlines, retries, fallbacks, the price written into each reply's usage
 * and the credit cap check through `RequestAudit.capReachedBy`.
 */
export interface ModelProvider {
  /** Retired model names a run may still send: a preset with the effort it stands for on the default model, and a retired spec with its replacement. */
  readonly aliases: { presetEffort: Readonly<Record<string, string>>; retiredSpec: Readonly<Record<string, string>> };
  /** The thinking levels `spec` accepts, or undefined when this provider does not list it. */
  efforts(spec: string): readonly string[] | undefined;
  /** Throws a `RunRefusedError` when runs may not use `spec`. */
  assertRunModel(spec: string): void;
  /** The `provider/model` that serves `spec`. */
  servingSpec(spec: string): string;
  tokenRate(spec: string): TokenRate;
  /** The workspace's own key for `provider`, or undefined to run on the runtime's own credentials. Throws a `RunRefusedError` when the run may not start. */
  customerKey(req: RunConfig, provider: string, apiBaseUrl: string): Promise<CustomerKey | undefined>;
  createRuntime(provider: string, audit?: RequestAudit, opts?: { customerKey?: CustomerKey }): Promise<ModelRuntime>;
  retrySettings(provider: string, modelId?: string, customerKey?: boolean): RetrySettings;
  /** The list price of `usage` on `model`, for usage served on a workspace's own key. */
  listCostUsd(model: Model<any>, usage: Usage): number;
  /** True when usage served by `provider` carries the cost it was billed at, which is never repriced from the model's list price. */
  keepsReportedCost(provider: string): boolean;
  /** The failure a request on a workspace's own key ended with, read from its error message, or null. */
  byokFailure(errorMessage: string | undefined): { code: ModelKeyFailure; message: string } | null;
  /** True when the run's spend has reached its credit cap. */
  balanceCapReached(input: BalanceCheckInput): boolean;
}

const THINKING_LEVELS: readonly ModelThinkingLevel[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

const ownKeys: ModelProvider = {
  aliases: { presetEffort: {}, retiredSpec: {} },
  efforts: () => THINKING_LEVELS,
  assertRunModel: () => {},
  servingSpec: (spec) => spec,
  tokenRate: () => "standard",
  customerKey: async () => undefined,
  createRuntime: () => ModelRuntime.create(),
  retrySettings: () => ({ enabled: true, maxRetries: 3, provider: { timeoutMs: 300_000, maxRetries: 0, maxRetryDelayMs: 60_000 } }),
  listCostUsd: (model, usage) => {
    try {
      const total = calculateCost(model, { ...usage, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }).total;
      return Number.isFinite(total) ? Math.max(0, total) : 0;
    } catch {
      return 0;
    }
  },
  keepsReportedCost: () => false,
  byokFailure: () => null,
  balanceCapReached: () => false,
};

let registered: ModelProvider | null = null;

/** With none registered, runs resolve models in pi's model registry and send them on the user's own provider keys. */
export function registerModelProvider(next: ModelProvider): void {
  registered = next;
}

/** True when a registered provider prices runs, so the run's credit caps apply. */
export function hasRegisteredModelProvider(): boolean {
  return registered !== null;
}

export function modelProvider(): ModelProvider {
  return registered ?? ownKeys;
}
