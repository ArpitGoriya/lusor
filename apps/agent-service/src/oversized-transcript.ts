import {
  convertToLlm,
  DEFAULT_COMPACTION_SETTINGS,
  estimateTokens,
  findCutPoint,
  generateSummaryWithUsage,
  getLatestCompactionEntry,
  serializeConversation,
  type SessionManager,
} from "@earendil-works/pi-coding-agent";
import type { Api, Model, Usage } from "@earendil-works/pi-ai";

const OPEN_BUDGET_TOKENS = 150_000;

function openBudgetTokens(model: Model<Api>): number {
  return model.contextWindow > 0
    ? Math.min(OPEN_BUDGET_TOKENS, Math.floor(model.contextWindow / 2))
    : OPEN_BUDGET_TOKENS;
}

const SUMMARIZER_INPUT_SHARE = 0.6;

const MAX_SUMMARY_PASSES = 8;

function addUsage(total: Usage | undefined, usage: Usage): Usage {
  if (!total) return { ...usage, cost: { ...usage.cost } };
  const optional = (a: number | undefined, b: number | undefined) =>
    a === undefined && b === undefined ? undefined : (a ?? 0) + (b ?? 0);
  return {
    input: total.input + usage.input,
    output: total.output + usage.output,
    cacheRead: total.cacheRead + usage.cacheRead,
    cacheWrite: total.cacheWrite + usage.cacheWrite,
    cacheWrite1h: optional(total.cacheWrite1h, usage.cacheWrite1h),
    reasoning: optional(total.reasoning, usage.reasoning),
    totalTokens: total.totalTokens + usage.totalTokens,
    cost: {
      input: total.cost.input + usage.cost.input,
      output: total.cost.output + usage.cost.output,
      cacheRead: total.cost.cacheRead + usage.cost.cacheRead,
      cacheWrite: total.cost.cacheWrite + usage.cost.cacheWrite,
      total: total.cost.total + usage.cost.total,
      totalFromProvider: Boolean(total.cost.totalFromProvider && usage.cost.totalFromProvider),
    },
  };
}

function serializedChars(message: Parameters<typeof convertToLlm>[0][number]): number {
  return serializeConversation(convertToLlm([message])).length;
}

export interface CompactedTranscript {
  tokensBefore: number;
  tokensAfter: number;
  summarizedMessages: number;
  passes: number;
  firstKeptEntryId: string;
}

export interface CompactOversizedTranscriptOptions {
  sessionManager: SessionManager;
  model: Model<Api>;
  streamFn: NonNullable<Parameters<typeof generateSummaryWithUsage>[9]>;
  keepRecentTokens?: number;
  maxSummaryPasses?: number;
  signal?: AbortSignal;
}

function replayedTokens(sessionManager: SessionManager): number {
  return sessionManager.buildSessionProjection().messages
    .reduce((sum, message) => sum + estimateTokens(message), 0);
}

export async function compactOversizedTranscript(
  opts: CompactOversizedTranscriptOptions,
): Promise<CompactedTranscript | undefined> {
  const { sessionManager, model, streamFn, signal } = opts;
  const tokensBefore = replayedTokens(sessionManager);
  const budget = openBudgetTokens(model);
  if (tokensBefore <= budget) return undefined;

  const projection = sessionManager.buildSessionProjection();
  const entries = projection.entries;
  const sources = entries.map((entry) => entry.sourceEntry);
  const keepRecentTokens = opts.keepRecentTokens ?? DEFAULT_COMPACTION_SETTINGS.keepRecentTokens;
  const cut = findCutPoint(sources, 0, sources.length, keepRecentTokens);
  const firstKeptIndex = cut.isSplitTurn && cut.turnStartIndex > 0
    ? cut.turnStartIndex
    : cut.firstKeptEntryIndex;
  const firstKept = sources[firstKeptIndex];
  const previous = getLatestCompactionEntry(sessionManager.getBranch());
  const boundaryStart = previous && entries[0]?.sourceEntry.id === previous.id ? 1 : 0;
  if (!firstKept || firstKeptIndex <= boundaryStart) return undefined;

  const history = entries.slice(boundaryStart, firstKeptIndex)
    .flatMap((entry) => entry.messages)
    .filter((message) => message.role !== "system" && message.role !== "compactionSummary");
  let summary = boundaryStart === 1 ? previous!.summary : undefined;
  if (history.length === 0) return undefined;

  const budgetChars = Math.floor(model.contextWindow * SUMMARIZER_INPUT_SHARE) * 4;
  const chars = history.map(serializedChars);
  const maxPasses = opts.maxSummaryPasses ?? MAX_SUMMARY_PASSES;
  const totalChars = chars.reduce((sum, n) => sum + n, 0);
  if (totalChars > budgetChars * maxPasses) {
    throw new Error(`${totalChars} serialised chars need more than ${maxPasses} summary passes`);
  }
  let usage: Usage | undefined;
  let passes = 0;
  for (let start = 0; start < history.length;) {
    if (passes === maxPasses) {
      throw new Error(`${history.length - start} messages left after ${maxPasses} summary passes`);
    }
    const chunkBudget = budgetChars - (summary?.length ?? 0);
    let end = start + 1;
    let inputChars = chars[start]!;
    while (end < history.length && inputChars + chars[end]! <= chunkBudget) {
      inputChars += chars[end]!;
      end++;
    }
    const result = await generateSummaryWithUsage(
      history.slice(start, end), model, undefined, undefined, undefined, signal, undefined, summary,
      undefined, streamFn,
    );
    signal?.throwIfAborted();
    summary = result.text;
    usage = addUsage(usage, result.usage);
    passes++;
    start = end;
  }

  sessionManager.appendCompaction(
    summary!, firstKept.id, tokensBefore, { readFiles: [], modifiedFiles: [] }, false, usage,
  );
  return {
    tokensBefore,
    tokensAfter: replayedTokens(sessionManager),
    summarizedMessages: history.length,
    passes,
    firstKeptEntryId: firstKept.id,
  };
}
