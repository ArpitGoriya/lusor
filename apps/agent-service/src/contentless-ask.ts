
function normalize(value: unknown): string {
  return typeof value === "string" ? value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() : "";
}

export function isContentlessAsk(_reason: unknown, question: unknown, options?: readonly string[] | null): boolean {
  if (options && options.length > 0) return false;
  const asked = normalize(question);
  return asked === "";
}

export function contentlessAskReply(): string {
  return "Not asked: this request carries no question, so the human has nothing to answer and the run did not pause. " +
    "Put why you need help in `reason` and the question itself in `question`. Continue from your progress: your plan, your progress list and the screens you read still apply. If you " +
    "are genuinely stuck, ask again with a real question — pass `options` when only a few answers are possible — " +
    "otherwise carry on with the next step of your plan.";
}
