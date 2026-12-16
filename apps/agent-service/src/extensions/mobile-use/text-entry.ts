/**
 * The longest text one stealth `type` can carry: the daemon's 6 s budget at its 8 ms per-key floor. The phone driver refuses
 * longer text with 400 `invalid_stealth_input`. Counted in UTF-16 code units, as the daemon types them.
 */
export const MAX_STEALTH_TEXT_CHARS = 750;

/**
 * Split text into consecutive stealth-typeable chunks of at most `max`
 * characters, preferring a whitespace boundary and never splitting inside a
 * grapheme (so no surrogate pair, combining mark or emoji ZWJ sequence is cut
 * in half and typed as mojibake).
 */
export function splitStealthText(
  text: string,
  max: number = MAX_STEALTH_TEXT_CHARS,
): string[] {
  if (text.length <= max) return [text];
  const segmenter =
    typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter("und", { granularity: "grapheme" })
      : undefined;
  const units: string[] = segmenter
    ? [...segmenter.segment(text)].map((s: { segment: string }) => s.segment)
    : [...text];
  const chunks: string[] = [];
  let current = "";
  let currentLen = 0;
  const flush = () => {
    if (current.length > 0) chunks.push(current);
    current = "";
    currentLen = 0;
  };
  let breakAt = -1;
  for (const unit of units) {
    const unitLen = unit.length;
    if (unitLen > max) {
      flush();
      breakAt = -1;
      const pieces = splitOversizedCluster(unit, max);
      for (const piece of pieces.slice(0, -1)) chunks.push(piece);
      current = pieces[pieces.length - 1] ?? "";
      currentLen = current.length;
      continue;
    }
    while (currentLen + unitLen > max && current.length > 0) {
      if (breakAt > 0 && breakAt < current.length) {
        chunks.push(current.slice(0, breakAt));
        current = current.slice(breakAt);
      } else {
        chunks.push(current);
        current = "";
      }
      currentLen = current.length;
      breakAt = -1;
    }
    current += unit;
    currentLen += unitLen;
    if (/\s/u.test(unit)) breakAt = current.length;
  }
  flush();
  return chunks;
}

function splitOversizedCluster(unit: string, max: number): string[] {
  const pieces: string[] = [];
  let i = 0;
  while (i < unit.length) {
    let end = Math.min(i + max, unit.length);
    if (end < unit.length) {
      const code = unit.charCodeAt(end - 1);
      if (code >= 0xd800 && code <= 0xdbff) end -= 1;
    }
    if (end <= i) end = Math.min(i + 2, unit.length);
    pieces.push(unit.slice(i, end));
    i = end;
  }
  return pieces;
}

const CODE_HEADS = "pass|sms|verification|verify|auth|security|confirmation|one_?time|2fa|mfa";
export const CODE_WORD = new RegExp(`(?<![a-z])(?:pin|otp|cvv|cvc|(?:${CODE_HEADS})_?code)(?![a-z])`);
export const CODE_CAPS_TOKEN = new RegExp(`^(?:pin|otp|cvv|cvc|(?:${CODE_HEADS})code)(?:code|input|field|entry|edit|text|number|value|box|view|digits?)*$`);
