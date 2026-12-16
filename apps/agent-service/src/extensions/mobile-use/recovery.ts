import type { AssistantMessage } from "@earendil-works/pi-ai/compat";
import { isRetryableAssistantError } from "@earendil-works/pi-ai";
import { modelProvider, type ModelKeyFailure } from "../../model-provider.js";
import { SCREEN_FOLLOWS } from "@lusor/local/typed-provenance";

const MODEL_UPSTREAM_ERROR_MESSAGE =
  "The model provider returned an error — the session could not continue.";

const MODEL_UNAVAILABLE_MESSAGE =
  "Lusor's AI service is temporarily unavailable. Please try again in a few minutes.";

export function modelUpstreamMessage(failureClass: string | undefined): string {
  return failureClass === "model_upstream_billing" || failureClass === "model_upstream_rate_limit"
    ? MODEL_UNAVAILABLE_MESSAGE
    : MODEL_UPSTREAM_ERROR_MESSAGE;
}

export type ModelUpstreamFailureClass =
  | `secret_required:${string}`
  | ModelKeyFailure
  | "undone_agent_end"
  | "unverified_prose_end"
  | "system_probe_refused"
  | "harm_refused"
  | "harm_unchecked"
  | "cost_overrun"
  | "session_shutdown"
  | "credits_exhausted"
  | "credit_limit_reached"
  | "recording_pause_failed"
  | "phone_offline"
  | "stream_unavailable"
  | "no_progress_loop"
  | "model_upstream_billing"
  | "model_upstream_rate_limit"
  | "model_upstream_auth"
  | "model_upstream";

/**
 * A provider error reduced to a provider-free class. pi gives the upstream response as a plain string, so the leading `402 ...`,
 * `HTTP 402 ...` and `status: 402` forms are matched. Never returns provider text.
 */
export function classifyModelUpstreamFailure(errorMessage: string): ModelUpstreamFailureClass {
  const leadingStatus = errorMessage.match(/^\s*(?:HTTP(?:\s+status)?\s*)?(\d{3})\b/i);
  const labelledStatus = errorMessage.match(
    /\b(?:HTTP(?:\s+status)?|status(?:\s+code)?)\s*[:=]?\s*(\d{3})\b/i,
  );
  const status = Number.parseInt((leadingStatus ?? labelledStatus)?.[1] ?? "", 10);
  if (status === 402 || /credit_limit|insufficient[\s_]balance/i.test(errorMessage)) return "model_upstream_billing";
  if (status === 429 || /rate[\s_]limit/i.test(errorMessage)) return "model_upstream_rate_limit";
  if (status === 401 || status === 403) return "model_upstream_auth";
  return "model_upstream";
}

export function recoverableModelError(errorMessage: string | undefined): boolean {
  if (!errorMessage) return false;
  if (modelProvider().byokFailure(errorMessage)) return false;
  if (classifyModelUpstreamFailure(errorMessage) !== "model_upstream") return false;
  if (/context.?(?:length|window)|maximum context|prompt is too long|too many tokens|invalid.?api.?key|unauthori[sz]ed|forbidden/i.test(errorMessage)) return false;
  return isRetryableAssistantError({ stopReason: "error", errorMessage } as AssistantMessage);
}

export function modelResumeMessage(screen: string | null | false): string {
  return "[Lusor] The model connection dropped mid-turn (a transient provider error), not the task. " + continueFromScreen(screen);
}

export function deviceRoutedTask(entries: readonly unknown[], from: number | undefined, by: "answer" | "unrouted" = "answer"): boolean {
  if (from === undefined) return false;
  for (let i = entries.length - 1; i >= from; i--) {
    const e = entries[i] as { type?: string; customType?: string; data?: { outcome?: unknown; route?: unknown; decision?: unknown } } | null;
    if (e?.type === "custom" && e.customType === "lusor-judge-route") {
      return by === "unrouted" ? e.data?.outcome !== "ok" && e.data?.decision === "device" : e.data?.outcome === "ok" && e.data?.route === "device";
    }
  }
  return false;
}

export const PROSE_STOP_CONTINUATIONS = 2;

export function proseStopMessage(task: string, screen: string | null | false): string {
  return (
    "[Lusor] Your last reply ended the turn without calling done(). " +
    (task ? `Your task (unchanged), as the user gave it at the start of this run:\n${task}\n\n` : "") +
    "This is a device task, so it ends only " +
    "with done(): if the task is not finished, finish it now; if it is, or it cannot be finished, call done() with " +
    "each row's lusor_status set to succeeded, partial or failed. " + continueFromScreen(screen)
  );
}

function continueFromScreen(screen: string | null | false): string {
  return (
    "Every action and tool result above already happened and stands: do NOT repeat any completed action. " +
    (screen
      ? `${SCREEN_FOLLOWS}${screen}`
      : screen === false
        ? "Continue from the conversation above."
        : "Call device_snapshot first to read the current screen, then continue from what it shows.")
  );
}
