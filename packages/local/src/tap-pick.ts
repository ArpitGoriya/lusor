import { EDITABLE_CLASS as EDITABLE } from "@lusor/format";
export { EDITABLE };

const STATUS_BAR_CONTAINER = /^\s*(?:\[\d+\] ?)?\s*(?:<\w+ id="(?:com\.android\.systemui:id\/)?(?:split_shade_status_bar|status_bar|status_bar_container)"|StatusBar,)/;
const SYSTEMUI_ID_LINE = /\bid="com\.android\.systemui[:/]/;
const lineDepth = (line: string) => {
  const m = /^(\s*)(?:\[\d+\] ?)?(\s*)/.exec(line)!;
  return m[1]!.length + m[2]!.length;
};

export function fastScreen(tree: string): string {
  const kept: string[] = [];
  let statusBarDepth = -1;
  for (const line of tree.replace(/^(?:iOS )?UI state[^\n]*\n/, "").split("\n")) {
    if (statusBarDepth >= 0 && lineDepth(line) > statusBarDepth) continue;
    statusBarDepth = STATUS_BAR_CONTAINER.test(line) ? lineDepth(line) : -1;
    if (statusBarDepth < 0 && !SYSTEMUI_ID_LINE.test(line)) kept.push(line);
  }
  return kept.join("\n");
}
