const MAP_SHOT_FIELDS = ["shot", "open_shot", "end_shot"] as const;

export function mapShotsShown(out: Record<string, unknown>): Record<string, unknown> {
  const { screenshots_kept: n, screenshot_ids: _ids, ...rest } = out;
  const strip = (it: unknown) => (it && typeof it === "object" && !Array.isArray(it)
    ? Object.fromEntries(Object.entries(it).filter(([k]) => !(MAP_SHOT_FIELDS as readonly string[]).includes(k))) : it);
  const pages = Array.isArray(out.pages)
    ? out.pages.map((g) => (g && typeof g === "object" && Array.isArray((g as { items?: unknown }).items) ? { ...g, items: (g as { items: unknown[] }).items.map(strip) } : g))
    : undefined;
  return { ...rest, ...(pages ? { pages } : {}),
    ...(typeof n === "number" && n > 0 ? { screenshots: `${n} kept as images of this step (the list after each swipe, each opened item's page at its open and its end), linked from the map's rows and items` } : {}) };
}
