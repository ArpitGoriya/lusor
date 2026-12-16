import { calculateCost, type Model, type Usage } from "@earendil-works/pi-ai/compat";
import { modelProvider } from "../../model-provider.js";

/** Pi's combined compaction and branch-summary usage drops the per-request key metadata but keeps the zero cost. */
export function customerKeyUsage(usage: Usage, model: Model<string> | undefined, keyProvider: string): number | null {
  const marked = usage as Usage & { servedBy?: unknown; customerKeyCostUsd?: unknown; provider?: unknown };
  if (marked.servedBy === "customer_key") {
    return typeof marked.customerKeyCostUsd === "number" && Number.isFinite(marked.customerKeyCostUsd)
      ? marked.customerKeyCostUsd : 0;
  }
  if (!keyProvider || model?.provider !== keyProvider || marked.provider !== undefined) return null;
  return modelProvider().listCostUsd(model, usage);
}

/**
 * The web app recognises a run stopped for credits by this copy's
 * opening words ("This workspace is out of credits") and shows a "See plans"
 * action. Changing the opening words removes that action; change both.
 */
const CREDITS_EXHAUSTED_MESSAGE =
  "This workspace is out of credits. Upgrade your plan or buy a credit pack to keep using agents.";

const CREDIT_LIMIT_MESSAGE = "The task reached its maxCredits limit before it finished.";

export function spendCapStop(creditLimit: boolean): {
  reason: "credit_limit_reached" | "credits_exhausted";
  summary: string;
} {
  return creditLimit
    ? { reason: "credit_limit_reached", summary: CREDIT_LIMIT_MESSAGE }
    : { reason: "credits_exhausted", summary: CREDITS_EXHAUSTED_MESSAGE };
}

export function parseBalanceCap(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === "") return null;
  const cap = Number(raw);
  return Number.isFinite(cap) && cap >= 0 ? cap : null;
}

export function estimateUsageCost(usage: Usage, model: Model<string> | undefined): number {
  if ((model !== undefined && modelProvider().keepsReportedCost(model.provider)) || (usage as Usage & { provider?: string }).provider) {
    return Number.isFinite(usage.cost?.total) ? usage.cost.total : 0;
  }
  const reportedCost = Number.isFinite(usage.cost?.total) ? usage.cost.total : 0;
  if (!model || !model.cost) return reportedCost;

  try {
    const pricedUsage: Usage = {
      ...usage,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    };
    const calculated = calculateCost(model, pricedUsage).total;
    return Number.isFinite(calculated) ? calculated : reportedCost;
  } catch {
    return reportedCost;
  }
}
