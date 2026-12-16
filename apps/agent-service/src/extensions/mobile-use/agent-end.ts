import type { AssistantMessage } from "@earendil-works/pi-ai/compat";
import { modelProvider } from "../../model-provider.js";
import { SECURE_ASK_OFFER, secretAskSentences, withoutSecretAsks } from "../../chat-secret-ask.js";
import { getPendingFailure } from "./registry.js";
import {
  recoverableModelError, modelResumeMessage, deviceRoutedTask, PROSE_STOP_CONTINUATIONS, proseStopMessage,
  classifyModelUpstreamFailure, modelUpstreamMessage,
} from "./recovery.js";
import type { MobileSession } from "./session.js";

export function registerAgentEnd(mobile: MobileSession): void {
  const {
    pi, console, config, readMode, reads, stopSignal, stopForStream, doneState, parkState,
    piRetriesModel, continueTask, secretAskBounce, requestTerminalVideoStop, writeEvent,
    resolveAwakeable, extractState,
  } = mobile;

  pi.on("agent_end", async (event, ctx) => {
    console.info(`[mobile-use] reads session=${config.session_id} mode=${readMode} tree=${reads.tree} picture=${reads.picture}`);
    if (ctx.hasUI) return;
    if (mobile.awakeableResolved || !config.completion_awakeable_id) return;
    if (doneState.completed || parkState.parked || parkState.pending) return;
    if (!config.deviceless && !stopSignal?.aborted && (await mobile.streamStillDown())) stopForStream();
    if (getPendingFailure(config.completion_awakeable_id)) {
      if (mobile.pendingFailureDelivery) await mobile.pendingFailureDelivery;
      return;
    }

    const lastAssistant = [...event.messages]
      .reverse()
      .find((m): m is AssistantMessage => m.role === "assistant");
    const stopReason = lastAssistant?.stopReason;
    if (stopReason === "aborted") return;

    if (stopReason === "error" && !mobile.modelResumed && !stopSignal?.aborted && recoverableModelError(lastAssistant?.errorMessage) &&
      !piRetriesModel?.()) {
      mobile.modelResumed = true;
      console.warn(`[mobile-use] recoverable model-stream error for session ${config.session_id} — resuming once`);
      await continueTask(modelResumeMessage);
      return;
    }

    let finalText = (lastAssistant?.content ?? [])
      .map((c) => c as { type: string; text?: string })
      .filter((c) => c.type === "text" && typeof c.text === "string" && c.text.trim().length > 0)
      .map((c) => (c.text as string).trim())
      .join("\n");

    const unverifiedProseStop = stopReason !== "error" &&
      (mobile.taskActedOnDevice || finalText.length === 0 || deviceRoutedTask(ctx.sessionManager.getEntries(), mobile.runEntriesFrom));
    const nudgedProseStop = unverifiedProseStop || (stopReason !== "error" &&
      deviceRoutedTask(ctx.sessionManager.getEntries(), mobile.runEntriesFrom, "unrouted"));
    if (nudgedProseStop && mobile.noProgressStop === null && mobile.proseContinuations < PROSE_STOP_CONTINUATIONS && !stopSignal?.aborted &&
      (config.output_schema === null || config.output_schema === undefined)) {
      mobile.proseContinuations++;
      console.warn(`[mobile-use] device task ended in prose without done() for session ${config.session_id} — ` +
        `continuation ${mobile.proseContinuations}/${PROSE_STOP_CONTINUATIONS}`);
      await continueTask((screen) => proseStopMessage(mobile.judgeTask, screen));
      return;
    }

    const secretAsks = secretAskSentences(finalText);
    if (secretAsks.length > 0 && stopReason !== "error") {
      if (!mobile.secretAskRefused && !stopSignal?.aborted && (config.output_schema === null || config.output_schema === undefined)) {
        mobile.secretAskRefused = true;
        await continueTask(() => `[Lusor] ${secretAskBounce(secretAsks)}`);
        return;
      }
      finalText = `${withoutSecretAsks(finalText)} ${SECURE_ASK_OFFER}`;
    }

    if (
      stopReason === "error" ||
      finalText.length === 0 ||
      unverifiedProseStop ||
      (config.output_schema !== null && config.output_schema !== undefined)
    ) {
      requestTerminalVideoStop();
      const isModelError = stopReason === "error";
      const rawModelError = isModelError ? (lastAssistant?.errorMessage ?? "") : "";
      const customerKeyFailure = isModelError ? modelProvider().byokFailure(rawModelError) : null;
      const modelFailureClass = isModelError && !customerKeyFailure
        ? classifyModelUpstreamFailure(rawModelError)
        : undefined;
      const message = customerKeyFailure
        ? customerKeyFailure.message
        : isModelError
        ? modelUpstreamMessage(modelFailureClass)
        : mobile.noProgressStop
          ? finalText || `Stopped after repeating ${mobile.noProgressStop.summary} with no screen progress.`
        : config.output_schema
          ? "Agent ended without satisfying the OUTPUT CONTRACT — the prose reply never passed done({ answer }) schema validation"
          : unverifiedProseStop
            ? `The agent stopped without confirming the task was finished.${finalText ? ` Its last message: ${finalText}` : ""}`
            : (doneState.summary ?? "Session ended without completing the task");
      console.error(
        `[mobile-use] agent ended without done() for session ${config.session_id} ` +
          `(stopReason=${stopReason ?? "none"}) — resolving completion awakeable as failed`,
      );
      if (isModelError) {
        console.error(
          `[mobile-use] raw upstream model error for session ${config.session_id}:`,
          rawModelError || "(no upstream error body supplied)",
        );
      }
      const failureClass = customerKeyFailure?.code ?? modelFailureClass ??
        (mobile.noProgressStop ? "no_progress_loop" : unverifiedProseStop ? "unverified_prose_end" : "undone_agent_end");
      writeEvent(
        "session.failed",
        {
          reason: failureClass,
          iteration: mobile.iterations,
          summary: message,
        },
        { stepIndex: mobile.iterations },
      );
      const failResult = await mobile.buildCompletionResult("failed", message, failureClass);
      try {
        await resolveAwakeable(config.control_url, config.completion_awakeable_id, failResult);
        mobile.awakeableResolved = true;
      } catch (e) {
        console.error("[mobile-use] failed to resolve awakeable on undone agent end:", e);
      }
      return;
    }

    console.warn(
      `[mobile-use] agent ended with text and no done() for session ${config.session_id} — ` +
        "resolving completion awakeable with the final assistant text",
    );
    doneState.completed = true;
    doneState.summary = finalText;
    extractState.extractions = [];
    extractState.schema = undefined;
    extractState.summary = undefined;
    extractState.tableTitle = undefined;
    extractState.kind = undefined;
    extractState.labels = undefined;
    extractState.outputMode = "unofficial";
    extractState.answer = undefined;
    writeEvent(
      "done",
      {
        summary: finalText,
        iteration: mobile.iterations,
        tool_calls_count: mobile.toolCallsCount,
        extractions_count: 0,
        undone_fallback: "text_only_agent_end",
      },
      { stepIndex: mobile.iterations },
    );
    let fallbackResult: Awaited<ReturnType<typeof mobile.buildCompletionResult>>;
    try {
      fallbackResult = await mobile.buildCompletionResult("completed", finalText);
    } finally {
      // Pi's dispose() does not emit session_shutdown; stop the recorder before resolving the completion.
      requestTerminalVideoStop();
    }
    try {
      await resolveAwakeable(config.control_url, config.completion_awakeable_id, fallbackResult);
      mobile.awakeableResolved = true;
    } catch (e) {
      console.error("[mobile-use] failed to resolve awakeable on text-only agent end:", e);
    }
  });
}
