export const IOS_BAR_MIN_PT = 44;
const IOS_BAR_MAX_PT = 64;
const IOS_SCROLL_CONTAINERS = new Set(["ScrollView", "Table", "CollectionView"]);
/** where a tap on the right side of the status bar, its battery area (iOS scrolls the front list to its top), may land, from the complete read:
 *  the battery's own frame, else the right of the bar's frame (the geometry); with no StatusBar element, the battery's side above a navigation bar directly under the bar. null (no tap) with more than one StatusBar, or any element
 *  outside the bar (nav bar, cell, button, text, whatever its size: all but windows and the half-screen-or-larger frames of a scroll container type) within 8 pt of the point. */
export const iosStatusBarTapPoint = (full: string, size: { width: number; height: number }): { x: number; y: number } | null => {
  const FRAME = /^(\s*)(?:\[\d+\] ?)?\s*(\w+), \{\{(-?[\d.]+), (-?[\d.]+)\}, \{(-?[\d.]+), (-?[\d.]+)\}\}(.*)$/;
  type El = { type: string; x: number; y: number; w: number; h: number; rest: string; inBar: boolean; inList: boolean; parent: number; wrapper?: true };
  const els: El[] = [];
  let barIndent = -1, listIndent = -1;
  const stack: Array<[number, number]> = [];
  for (const line of full.split("\n")) {
    const m = FRAME.exec(line);
    if (!m) continue;
    const indent = m[1]!.length, type = m[2]!;
    while (stack.length && stack[stack.length - 1]![0] >= indent) stack.pop();
    const parent = stack.length ? stack[stack.length - 1]![1] : -1;
    stack.push([indent, els.length]);
    if (barIndent >= 0 && indent <= barIndent) barIndent = -1;
    const inBar = barIndent >= 0;
    if (listIndent >= 0 && indent <= listIndent) listIndent = -1;
    const inList = listIndent >= 0;
    if (listIndent < 0 && IOS_SCROLL_CONTAINERS.has(type) && Number(m[5]) * Number(m[6]) >= size.width * size.height / 2) listIndent = indent;
    if (type === "StatusBar" && barIndent < 0) barIndent = indent;
    els.push({ type, x: Number(m[3]), y: Number(m[4]), w: Number(m[5]), h: Number(m[6]), rest: m[7]!, inBar: inBar || type === "StatusBar", inList, parent });
  }
  for (const c of els) {
    const o = els[c.parent];
    if (o && o.type === "Other" && IOS_SCROLL_CONTAINERS.has(c.type) && c.w * c.h >= size.width * size.height / 2 && !/\b(?:label|value): /.test(o.rest)
      && Math.abs(o.x - c.x) <= 1 && Math.abs(o.y - c.y) <= 1 && Math.abs(o.w - c.w) <= 1 && Math.abs(o.h - c.h) <= 1) o.wrapper = true;
  }
  const bars = els.filter((e) => e.type === "StatusBar");
  if (bars.length === 0) {
    if (!(size.height > size.width)) return null;
    const outside = els.filter((e) => e.type !== "Application" && e.type !== "Window" && !e.wrapper && !(IOS_SCROLL_CONTAINERS.has(e.type) && e.w * e.h >= size.width * size.height / 2));
    const navs = outside.filter((e) => e.type === "NavigationBar");
    if (navs.length === 0 || navs.some((e) => e.y < IOS_BAR_MIN_PT || e.y > IOS_BAR_MAX_PT)) return null;
    const content = outside.filter((e) => !e.inList);
    const bottom = Math.min(...navs.map((e) => e.y));
    const cap = Math.min(bottom, IOS_BAR_MAX_PT - 5) - 4;
    const rx = 0.76 * size.width, ry = Math.min(0.25 * bottom, cap - 8), rw = 0.18 * size.width, rh = Math.min(0.45 * bottom, cap - ry);
    if (content.some((e) => e.x < rx + rw && e.x + e.w > rx && e.y < ry + rh && e.y + e.h > ry)) return null;
    return { x: Math.round(rx + rw / 2), y: Math.round(ry + rh / 2) };
  }
  if (bars.length !== 1) return null;
  const bar = bars[0]!;
  if (!(bar.w > 0 && bar.h > 0) || bar.y > 1 || bar.h > size.height / 8) return null;
  const battery = els.find((e) => e.inBar && e.x >= bar.x + bar.w / 2 && /battery/i.test(e.rest) && e.w > 0 && e.h > 0);
  const x = Math.round(battery ? battery.x + battery.w / 2 : bar.x + bar.w * 0.85), y = Math.round(battery ? battery.y + battery.h / 2 : bar.y + bar.h / 2);
  const m = 8;
  for (const e of els) {
    if (e.inBar || e.wrapper || e.type === "Application" || e.type === "Window" || (IOS_SCROLL_CONTAINERS.has(e.type) && e.w * e.h >= size.width * size.height / 2)) continue;
    if (x >= e.x - m && x <= e.x + e.w + m && y >= e.y - m && y <= e.y + e.h + m) return null;
  }
  return { x, y };
};
