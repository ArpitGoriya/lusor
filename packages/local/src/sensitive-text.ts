export const CREDENTIAL_PARAM =
  /[?&#](?:x-amz-[\w-]*|x-goog-[\w-]*|signature|sig|token|access_token|id_token|refresh_token|auth|authorization|key|api_key|apikey|credential|code|secret|password|expires)=/i;

const TOKEN_SHAPES: readonly RegExp[] = [
  /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b[spr]k_(?:live|test)_\w{8,}/,
  /\bsk-[\w-]{16,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bxox[abpr]-[\w-]{10,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bAIza[\w-]{30,}/,
];
const LABELLED = /\b(?:password|passcode|passwd|pin|otp|one[- ]time code|verification code|api[ _-]?key|secret|token)\b\s*[:=]\s*\S/i;
const ONE_TIME_CODE = /^\d{4,8}$/;
const OPAQUE = /^[A-Za-z0-9_+=~-]{20,}$/;

export function suspectedSensitiveText(text: string): boolean {
  const t = text.trim();
  if (t === "") return false;
  if (CREDENTIAL_PARAM.test(t) || LABELLED.test(t) || ONE_TIME_CODE.test(t)) return true;
  if (TOKEN_SHAPES.some((shape) => shape.test(t))) return true;
  return OPAQUE.test(t) && /\d/.test(t) && /[A-Za-z]/.test(t);
}
