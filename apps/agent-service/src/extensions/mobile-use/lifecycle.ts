import type { Usage } from "@earendil-works/pi-ai/compat";
import { FALLBACK_OVER_CAP_ERROR, modelProvider } from "../../model-provider.js";
import { stopCause } from "../../stop-cause.js";
import { spendCapStop } from "./costs.js";
import {
  takePartialOutput, notePendingFailure, resolveAwakeableRaw, flushAppMap, getAwakeableOutcome,
  getPendingFailure, resolveCompletionWithRetry,
} from "./registry.js";
import type { ModelUpstreamFailureClass } from "./recovery.js";
import type { MobileSession } from "./session.js";

export function registerLifecycle(mobile: MobileSession) {
  const {
    sessionStartedAt, config, requestAudit, pi, modelSpec, recordUsage, console, writeEvent,
    filterCompletion, stopForSpendCap, resolveAwakeable, extractSession, provenance, parkState,
    stopVideoRecording, stopVideoRecordingAtTerminal, doneState, rejectAwakeable,
    buildProgressInjection, ledgerState, stopSignal,
  } = mobile;

  const pastPools = () => {
    const elapsedSecs = (Date.now() - sessionStartedAt) / 1_000;
    return {
      phoneSecs: Math.max(0, elapsedSecs - (config.phone_pool_remaining_secs ?? 0)),
      videoSecs: config.recording_enabled ? Math.max(0, elapsedSecs - (config.video_pool_remaining_secs ?? 0)) : 0,
    };
  };
  const balanceCapReached = (extraUsd = 0): boolean => {
    if (config.balance_cap_usd === null) return false;
    const { phoneSecs, videoSecs } = pastPools();
    const frontierExtra = config.token_rate === "frontier" ? extraUsd : 0;
    return modelProvider().balanceCapReached({
      standardUsd: mobile.estimatedCostUsd + extraUsd - mobile.frontierCostUsd - frontierExtra,
      frontierUsd: mobile.frontierCostUsd + frontierExtra,
      standardCapUsd: config.balance_cap_usd,
      frontierCapUsd: config.frontier_balance_cap_usd ?? config.balance_cap_usd,
      customerKeyUsd: mobile.customerKeyCostUsd,
      byokFeeCapUsd: config.byok_fee_balance_cap_usd,
      minutes: [
        { secs: phoneSecs, capSecs: config.phone_balance_cap_secs },
        { secs: videoSecs, capSecs: config.video_balance_cap_secs },
      ],
      capCredits: config.balance_cap_credits,
    });
  };
  if (requestAudit && config.balance_cap_usd !== null) requestAudit.capReachedBy = (usd) => balanceCapReached(usd);

  pi.on("message_end", async (event, ctx) => {
    if (event.message.role === "assistant") {
      const served = ctx.modelRegistry.find(event.message.provider, event.message.model) ?? ctx.model;
      mobile.lastAssistantInferenceModel = modelSpec(served);
      if ("usage" in event.message && event.message.usage) {
        recordUsage(event.message.usage as Usage, served, config.token_rate);
      }
    }

    if (mobile.spendCapStopped) return;
    const fallbackRefused = event.message.role === "assistant" && event.message.stopReason === "error" &&
      event.message.errorMessage === FALLBACK_OVER_CAP_ERROR;
    if (config.balance_cap_usd !== null && (fallbackRefused || balanceCapReached())) {
      const { phoneSecs, videoSecs } = pastPools();
      const stop = spendCapStop(config.credit_limit);
      console.error(
        `[mobile-use] ${stop.reason}${fallbackRefused ? " (the next reply's uncached fallback would pass the cap)" : ""}: debitable $${mobile.estimatedCostUsd.toFixed(4)} (frontier $${mobile.frontierCostUsd.toFixed(4)}, customer-key list $${mobile.customerKeyCostUsd.toFixed(4)}) reaches the ${config.credit_limit ? "task's maxCredits" : "workspace balance"} (${config.balance_cap_credits ?? "?"} credits, $${config.balance_cap_usd} standard, $${config.frontier_balance_cap_usd ?? config.balance_cap_usd} frontier, ${config.byok_fee_balance_cap_usd === null ? "no BYOK fee" : `$${config.byok_fee_balance_cap_usd} BYOK list`}, phone cap ${config.phone_balance_cap_secs ?? "none"} s, recording cap ${config.video_balance_cap_secs ?? "none"} s); phone ${phoneSecs.toFixed(0)} s and recording ${videoSecs.toFixed(0)} s past their pools. Shutting down.`,
      );
      writeEvent(
        "session.failed",
        {
          reason: stop.reason,
          summary: stop.summary,
          cost_usd: mobile.estimatedCostUsd,
          limit_usd: config.balance_cap_usd,
          iteration: mobile.iterations,
        },
        { stepIndex: mobile.iterations },
      );
      if (!mobile.awakeableResolved && config.completion_awakeable_id) {
        const completion = await mobile.buildCompletionResult("failed", stop.summary, stop.reason, "cancel");
        const partial = takePartialOutput(config.session_id, stopCause(stop.reason));
        const failResult = filterCompletion(mobile.withPartialOutput(completion, partial));
        notePendingFailure(config.completion_awakeable_id, { message: stop.summary, failureClass: stop.reason, result: failResult, partial });
        try {
          await resolveAwakeableRaw(config.control_url, config.completion_awakeable_id, failResult);
          mobile.awakeableResolved = true;
        } catch (e) {
          console.error("[mobile-use] Failed to resolve awakeable on credits exhausted:", e);
        }
      }
      stopForSpendCap(ctx);
      return;
    }

    const currentCost = mobile.estimatedCostUsd + mobile.customerKeyCostUsd;
    if (currentCost > config.max_session_cost) {
      console.error(
        `[mobile-use] Cost overrun: $${currentCost.toFixed(4)} exceeds max $${config.max_session_cost}. Shutting down.`,
      );

      writeEvent(
        "session.failed",
        {
          reason: "cost_overrun",
          cost_usd: currentCost,
          limit_usd: config.max_session_cost,
          iteration: mobile.iterations,
        },
        { stepIndex: mobile.iterations },
      );

      if (!mobile.awakeableResolved && config.completion_awakeable_id) {
        const failResult = await mobile.buildCompletionResult("failed", "Cost overrun — session killed", "cost_overrun", "cancel");
        try {
          await resolveAwakeable(config.control_url, config.completion_awakeable_id, failResult);
          mobile.awakeableResolved = true;
        } catch (e) {
          console.error("[mobile-use] Failed to resolve awakeable on cost overrun:", e);
        }
      }

      stopForSpendCap(ctx);
    }
  });

  pi.on("session_shutdown", async (_event, _ctx) => {
    mobile.judgeSessionClosed = true;
    mobile.pictureReader?.cancel();
    void flushAppMap(config.session_id).catch((e) => console.warn("[mobile-use] app-map send failed:", e));
    extractSession.abort();
    provenance.clear();
    if (parkState.parked) {
      try {
        await stopVideoRecording("park");
      } catch (error) {
        console.error("[mobile-use] parked recording pause retry failed:", error);
        return;
      }
    } else {
      await stopVideoRecordingAtTerminal();
    }
    if (doneState.completed || parkState.parked || mobile.credentialRefusal) {
    } else {
      writeEvent(
        "session.failed",
        {
          reason: "session_shutdown",
          iteration: mobile.iterations,
          summary: doneState.summary ?? "Session ended without completing the task",
        },
        { stepIndex: mobile.iterations },
      );
    }

    if (pendingFailureDelivery) await pendingFailureDelivery;
    if (
      !mobile.awakeableResolved &&
      config.completion_awakeable_id &&
      !getAwakeableOutcome(config.completion_awakeable_id)
    ) {
      mobile.awakeableResolved = true;
      const shutdownStatus = doneState.completed
        ? "completed"
        : parkState.parked
          ? "awaiting_human"
          : "failed";
      const shutdownMessage = doneState.completed
        ? (doneState.summary ?? "Task completed")
        : parkState.parked
          ? "Waiting for human input — run parked"
          : (doneState.summary ?? "Session ended without completing the task");
      const pendingFailure = getPendingFailure(config.completion_awakeable_id!);
      const shutdownResult = pendingFailure?.result ?? filterCompletion(pendingFailure
        ? await mobile.buildCompletionResult("failed", pendingFailure.message, pendingFailure.failureClass as ModelUpstreamFailureClass)
        : await mobile.buildCompletionResult(shutdownStatus, shutdownMessage, shutdownStatus === "failed" ? "session_shutdown" : undefined));
      try {
        await resolveAwakeableRaw(config.control_url, config.completion_awakeable_id, shutdownResult);
      } catch (resolveErr) {
        console.error("[mobile-use] Failed to resolve awakeable on shutdown:", resolveErr);
        try {
          await rejectAwakeable(
            config.control_url,
            config.completion_awakeable_id,
            pendingFailure
              ? `${pendingFailure.failureClass}: ${pendingFailure.message}`
              : `Session ended: ${resolveErr instanceof Error ? resolveErr.message : resolveErr}`,
          );
        } catch (rejectErr) {
          console.error("[mobile-use] Also failed to reject awakeable:", rejectErr);
        }
      }
    }
  });

  pi.on("session_compact", async (event, ctx) => {
    if (event.compactionEntry.usage) {
      recordUsage(event.compactionEntry.usage, ctx.model, config.token_rate);
    }
    const injection = buildProgressInjection();
    if (!injection) return;
    try {
      await pi.sendMessage(
        { customType: "mobile-use-progress-restored", content: injection, display: true },
        { deliverAs: "steer", triggerTurn: false },
      );
      console.info(
        `[mobile-use] progress re-injected after ${event.reason} compaction (${ledgerState.cells.length} cell(s), cursor=${ledgerState.cursor ? "set" : "none"})`,
      );
      writeEvent(
        "progress_restored",
        {
          reason: event.reason,
          cursor_next: ledgerState.cursor?.next ?? null,
          ledger_cells: ledgerState.cells.length,
          iteration: mobile.iterations,
        },
        { stepIndex: mobile.iterations },
      );
    } catch (e) {
      console.warn("[mobile-use] progress injection failed:", e);
    }
  });

  pi.on("session_tree", async (event, ctx) => {
    if (event.summaryEntry?.usage) {
      recordUsage(event.summaryEntry.usage, ctx.model, config.token_rate);
    }
  });

  let pendingFailureDelivery: Promise<void> | null = null;
  function deliverPendingFailure(signal?: AbortSignal): Promise<void> {
    if (pendingFailureDelivery) return pendingFailureDelivery;
    pendingFailureDelivery = (async () => {
      const id = config.completion_awakeable_id;
      const pending = id ? getPendingFailure(id) : undefined;
      if (!id || !pending || mobile.awakeableResolved) return;
      if (pending.result === undefined) {
        const completion = await mobile.buildCompletionResult("failed", pending.message, pending.failureClass as ModelUpstreamFailureClass);
        pending.partial = takePartialOutput(config.session_id, stopCause(pending.failureClass));
        pending.result = filterCompletion(mobile.withPartialOutput(completion, pending.partial));
      }
      if (await resolveCompletionWithRetry(config.control_url, id, pending.result, { signal, timeoutMs: 5_000 })) {
        mobile.awakeableResolved = true;
      }
    })();
    return pendingFailureDelivery;
  }

  pi.on("tool_result", async (_event, ctx) => {
    if (!(mobile.phoneOffline ?? mobile.streamStop) || ctx.signal?.aborted || stopSignal?.aborted) return;
    await deliverPendingFailure(ctx.signal);
    if (!ctx.signal?.aborted && !stopSignal?.aborted) ctx.abort();
  });

  return {
    deliverPendingFailure,
    get pendingFailureDelivery() { return pendingFailureDelivery; },
  };
}
