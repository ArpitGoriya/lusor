/**
 * The keys a press accepts: Playwright's key names, plus `Search`, the search or go key of a phone's keyboard.
 */
export const PRESS_KEYS = [
  "Enter", "Backspace", "Tab", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Search",
] as const;

export type PressKey = (typeof PRESS_KEYS)[number];
