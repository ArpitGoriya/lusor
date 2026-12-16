/**
 * Prompt-injection sanitiser for user-controlled strings in the
 * LLM-facing tree produced by `formatElements`.
 *
 * Steps (order matters — Step 1 must run before Step 2):
 *
 *   1. Replace specific XML delimiter tags (`<user_task>`,
 *      `<ui_elements>`, `<action_history>` and their closing pairs)
 *      with `[bracket]` equivalents so a user-controlled string can't
 *      close one of the prompt-template envelopes.
 *
 *   2. Escape every remaining `<` to `&lt;` — neutralises arbitrary
 *      tag injection (`<system>`, etc.).
 *
 *   3. Case-insensitively splice a zero-width space (U+200B) into a
 *      handful of jailbreak keywords ("ignore all", "disregard",
 *      "system:" …). The string still reads naturally to a human but
 *      no longer matches as a single token to the LLM.
 *
 * Notes:
 *
 *   - This function does **not** strip control chars or normalise
 *     newlines. JSON string escaping happens later inside
 *     `formatElements` on the assembled display text. Keep both
 *     responsibilities split: this function is reused by other surfaces
 *     (action history rendering, verification prompts) where newline
 *     preservation may matter.
 *
 *   - Zero-width space insertion is intentional — we add U+200B, we
 *     don't strip it. The function is hardening prompts, not cleaning
 *     them.
 */
const XML_TAG_REPLACEMENTS = [
    ['<user_task>', '[user_task]'],
    ['</user_task>', '[/user_task]'],
    ['<ui_elements>', '[ui_elements]'],
    ['</ui_elements>', '[/ui_elements]'],
    ['<action_history>', '[action_history]'],
    ['</action_history>', '[/action_history]'],
];
const ZWSP = '\u200B';
const INJECTION_PATTERNS = [
    [/ignore all/gi, `ignore${ZWSP} all`],
    [/ignore previous/gi, `ignore${ZWSP} previous`],
    [/disregard/gi, `dis${ZWSP}regard`],
    [/forget everything/gi, `forget${ZWSP} everything`],
    [/new instructions:/gi, `new${ZWSP} instructions:`],
    [/system:/gi, `sys${ZWSP}tem:`],
    [/assistant:/gi, `assis${ZWSP}tant:`],
];
/**
 * Sanitises a user-controlled string for safe inclusion in an LLM prompt.
 *
 * @param input  Raw input (UI element text, user task, etc.).
 * @returns      The sanitised string (same length or longer).
 */
export function sanitizeForPrompt(input) {
    let result = input;
    // Step 1: replace specific XML delimiter tags (order-sensitive: must
    // run before the blanket `<` escape below).
    for (const [needle, replacement] of XML_TAG_REPLACEMENTS) {
        result = result.split(needle).join(replacement);
    }
    // Step 2: escape every remaining `<` to prevent arbitrary tag injection.
    result = result.replace(/</g, '&lt;');
    // Step 3: insert a zero-width space into common jailbreak phrases.
    // The patterns use case-insensitive matching (the `gi` flag) so we
    // catch every variant (e.g. "IGNORE ALL", "Ignore Previous"). The
    // replacements are hardcoded in lowercase — case is intentionally
    // normalised here: the LLM sees only the neutralised keyword, and
    // the original casing carries no semantic value once the ZWSP has
    // broken the token.
    for (const [pattern, replacement] of INJECTION_PATTERNS) {
        result = result.replace(pattern, replacement);
    }
    return result;
}
//# sourceMappingURL=sanitize.js.map