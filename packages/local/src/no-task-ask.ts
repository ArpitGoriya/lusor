import { userTaskBlock } from "./task-framing.js";

const NO_TASK_ASK_PATTERNS: readonly RegExp[] = [
  /\bno (?:concrete |specific |actual |explicit |clear )?(?:task|request|instructions?)\b(?! (?:button|field|form|tab|page|screen|list|row))/i,
  /\b(?:don't|do not|didn't|did not|can't|cannot) (?:see|find|have)(?: (?:a|an|any|the|this|my|your|the user's))?(?: (?:concrete|specific|actual|explicit|clear))? (?:task|request|instructions?)\b(?! (?:button|field|form|tab|page|screen|list|row))/i,
  /\b(?:task|request) (?:is|was) (?:missing|not (?:given|specified|provided|stated))\b/i,
];

const SCOPED_CLAIM = /^\s*(?:(?:was|were|is|are|has been|have been) )?(?:given|specified|provided|stated|included|mentioned)?\s*(?:(?:for|about|on|regarding|as to|of|to)|(?:specifying|naming|saying|indicating|telling|defining|explaining|showing|listing|detailing|describing|identifying|clarifying|stating|mentioning)) +(?!(?:this|the|your|my) (?:turn|run|session|conversation|message|task|request)\b|me\b|you\b|now\b|(?:what to do|what (?:i|we) (?:(?:should|need to|have to|must|could|would) )?(?:do|be doing)|what (?:the )?(?:task|request|job) (?:is|was|will be)|how to (?:proceed|go about (?:it|this|that)|do (?:it|this|that)))\b(?:\s+(?:here|now|next))?\s*(?:$|[,;:]|[-–—](?=\s|$)|—))\S/i;

const OFFERS_ALTERNATIVES = /\b(?:which|whether)\b|\S\s+or\s+\S/i;

function claimsNoTask(text: string): boolean {
  return NO_TASK_ASK_PATTERNS.some((p) => {
    for (const m of text.matchAll(new RegExp(`${p.source}(?<rest>[^.?!\n]*)`, "gi"))) {
      if (!SCOPED_CLAIM.test(m.groups?.rest ?? "")) return true;
    }
    return false;
  });
}

export function isNoTaskAsk(reason: unknown, question: unknown, options?: readonly string[] | null): boolean {
  if (options && options.length > 0) return false;
  const q = typeof question === "string" ? question : "";
  if (claimsNoTask(q)) return true;
  if (OFFERS_ALTERNATIVES.test(q)) return false;
  return claimsNoTask(typeof reason === "string" ? reason : "");
}

export function noTaskAskReply(task: string): string {
  return "Not asked: this run has a task. The user's request, as given at the start of this run:\n" +
    `${userTaskBlock(task)}\n\n` +
    "Continue from your progress: your plan, progress list and the screens you read still apply. " +
    "If the task itself is genuinely unclear, ask again with request_human; that ask goes to the human.";
}
