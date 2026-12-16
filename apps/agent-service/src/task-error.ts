import { InterruptionStop } from "@lusor/local/interruption";
import { ScrapeAddressError, ScrapeStepError } from "./scrape.js";

const CODED = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*(?::|$)/u;

/**
 * A task failure's `error` text: `<code>: <detail>`, where `<code>` is lowercase snake_case and the caller branches on
 * `error.split(":")[0]`. Text that already starts with a code keeps it.
 */
export function codedFailure(code: string, detail: string): string {
  return CODED.test(detail) ? detail : `${code}: ${detail}`;
}

const REFUSAL_CODES = new Set([
  "unknown_app", "app_not_installed", "app_open_failed", "page_load_failed", "unsupported_address", "invalid_address",
  "wrong_app", "no_app", "step_failed", "needs_help", "passcode_prompt", "passcode_prompt_unchecked", "stream_unavailable",
]);

export function toolRefusal(error: unknown, message = error instanceof Error ? error.message : String(error)): string | undefined {
  const coded = codedFailure(failureCodeOf(error, "script"), message);
  return REFUSAL_CODES.has(coded.split(":")[0]!) ? coded : undefined;
}

export function failureCodeOf(error: unknown, fallback: string): string {
  if (error instanceof InterruptionStop) return error.person ? "needs_help" : "stopped";
  if (error instanceof ScrapeAddressError) return "invalid_address";
  if (error instanceof ScrapeStepError) return "step_failed";
  return fallback;
}
