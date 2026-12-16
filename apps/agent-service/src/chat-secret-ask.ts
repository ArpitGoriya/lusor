const SECRET = String.raw`(?:password|passcode|verification code|login code|sign-in code|2fa|one-time code|otp|credentials?|login details)(?!\s+(?:manager|policy|method|requirements?|rules?|screen))`;
const IMPERATIVE = String.raw`(?:^\s*|[,;:]\s*|\b(?:and|then|please|just|can you|could you|would you)\s+)`;
const SPAN_WITHOUT_IF = String.raw`(?:(?!\b(?:if|whether)\b)[^.?!]){0,80}`;
const ASKS = [
  new RegExp(String.raw`${IMPERATIVE}(?:send|share|give|provide|tell|paste|reply with)\b${SPAN_WITHOUT_IF}\b${SECRET}\b`, "i"),
  new RegExp(String.raw`${IMPERATIVE}(?:[Ss]end|[Ss]hare|[Gg]ive|[Pp]rovide|[Tt]ell|[Pp]aste|[Rr]eply with)\b${SPAN_WITHOUT_IF}\bPIN\b`),
  new RegExp(String.raw`\b(?:what(?:['’]s| is| are)|which)\b[^.?!]{0,60}\b${SECRET}\b[^.?!]*\?`, "i"),
];
const SECURE_PATH = /secure (?:prompt|composer|box|field|ask)|securely|yourself|on the (?:phone|screen|device)|vault/i;

export const SECURE_ASK_OFFER = "If you want me to try again, tell me, and the phone will ask for the password securely.";

const SENTENCE_BREAK = /((?<=[.?!])\s+|\n+)/;
const isSecretAsk = (sentence: string): boolean => ASKS.some((ask) => ask.test(sentence)) && !SECURE_PATH.test(sentence);

export function secretAskSentences(text: string): string[] {
  return text.split(SENTENCE_BREAK).filter((part, i) => i % 2 === 0 && isSecretAsk(part));
}

export function withoutSecretAsks(text: string): string {
  const parts = text.split(SENTENCE_BREAK);
  const kept = parts.filter((part, i) => !isSecretAsk(i % 2 === 0 ? part : parts[i - 1]));
  return kept.length === parts.length ? text : kept.join("").trim();
}
