import type { ListingElement } from "./listing-tree.js";

/** What the rule reads of an element: its kind, its drawn words and its frame (in the screen's tap units). */
type TabCandidate = Pick<ListingElement, "type" | "label" | "frame">;

export const TAB_BAR_SHARE = 0.85;
const TAB_BAR_MIN = 3;
const TAB_ICON_GAP = 12;

const mid = (e: TabCandidate) => e.frame[1] + e.frame[3] / 2;
const nameKey = (label: string) => label.normalize("NFKC").replace(/[-_\s]+/gu, " ").trim().toLowerCase();

/** The icon a tab bar draws above a label: an icon whose centre is over the label and which ends just above it. */
function tabIcon<E extends TabCandidate>(label: TabCandidate, els: readonly E[]): E | undefined {
  const cx = label.frame[0] + label.frame[2] / 2;
  return els.find((icon) => {
    if (icon.type !== "icon") return false;
    const bottom = icon.frame[1] + icon.frame[3];
    return Math.abs(icon.frame[0] + icon.frame[2] / 2 - cx) <= Math.max(label.frame[2], icon.frame[2]) / 2 &&
      bottom <= mid(label) && bottom >= label.frame[1] - TAB_ICON_GAP;
  });
}

/**
 * The tab bar's labels on a screen `height` tall, left to right, or none when it draws no tab bar: at least TAB_BAR_MIN labels on
 * one bottom band, each under its own tab icon. Footer text, a copyright line or a row of plain buttons draws no icon over each
 * label, so aligned words alone are no tab bar. A bar that draws one name twice has no tab an address can name, so it is none.
 */
export function tabLabels<E extends TabCandidate>(els: readonly E[], height: number): E[] {
  const floor = height * TAB_BAR_SHARE;
  const low = els.filter((e) => (e.type === "text" || e.type === "button") && e.label.trim() && mid(e) >= floor);
  if (low.length < TAB_BAR_MIN) return [];
  const h = Math.max(1, Math.min(...low.map((e) => e.frame[3])));
  const lowest = low.reduce((a, e) => (mid(e) > mid(a) ? e : a));
  const band = low.filter((e) => Math.abs(mid(e) - mid(lowest)) <= h);
  if (band.length < TAB_BAR_MIN || !band.every((e) => tabIcon(e, els))) return [];
  if (new Set(band.map((e) => nameKey(e.label))).size !== band.length) return [];
  return [...band].sort((a, b) => a.frame[0] - b.frame[0]);
}
