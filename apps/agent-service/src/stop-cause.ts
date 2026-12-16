export const RESTART_REASON = "interrupted by restart";
export const STOP_CAUSES = new Map([
  ["max duration reached", "it reached its time limit"],
  ["credits exhausted", "the workspace ran out of credits"],
  ["credit limit reached", "it reached its credit limit"],
  ["phone offline", "the phone went offline"],
  ["stream unavailable", "the phone's screen stream stopped reaching us"],
  ["idle timeout", "the phone was idle too long"],
  [RESTART_REASON, "the service running it restarted"],
]);

export function stopCause(reason: string | undefined): string | undefined {
  const canonical = (reason ?? "").split("|")[0].replaceAll("_", " ");
  return canonical === "cancelled by user" ? "the user stopped it" : STOP_CAUSES.get(canonical);
}
