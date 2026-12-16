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
/**
 * Sanitises a user-controlled string for safe inclusion in an LLM prompt.
 *
 * @param input  Raw input (UI element text, user task, etc.).
 * @returns      The sanitised string (same length or longer).
 */
export declare function sanitizeForPrompt(input: string): string;
//# sourceMappingURL=sanitize.d.ts.map