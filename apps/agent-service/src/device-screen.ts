/**
 * The screen a device-mode session reads, as compact JSON whose keys are the device.* selector fields, so an element maps straight
 * to a call: `{"type":"Button","res":"BackButton"}` is `device.tap({res: "BackButton"})`. Same elements, order and text rules as
 * the `[N]` tree, without the indices.
 */
import { filterByType, isActionable, isEditable, isInteractive, sanitizeForPrompt, type OnlyFilter, type StructuredNode, type Verbosity } from "@lusor/format";
import { headingOf, iosAppOf, parseTree } from "@lusor/local/element-ids";

/** One element as a device.* selector names it. */
export interface DeviceScreenElement {
  /** Generational snapshot ref (`e0`, `e1`, ...), stamped by InteractEngine. */
  ref?: string;
  /** The element's class, short (`android.widget.Button` → `Button`; on iOS as the driver prints it). */
  type: string;
  text?: string;
  desc?: string;
  res?: string;
  box?: [number, number, number, number];
  checked?: true;
  selected?: true;
  disabled?: true;
  focused?: true;
  value?: string;
}

export interface DeviceScreen {
  seq?: number;
  app?: string;
  title?: string;
  elements: DeviceScreenElement[];
}

export interface DeviceScreenOptions {
  app?: string;
  title?: string;
  only?: OnlyFilter;
  verbosity?: Verbosity;
}

const shortClass = (name: string): string => {
  const at = name.lastIndexOf(".");
  return sanitizeForPrompt(at === -1 ? name : name.slice(at + 1));
};

const shortId = (id: string): string => {
  const at = id.lastIndexOf("/");
  return sanitizeForPrompt(at === -1 ? id : id.slice(at + 1));
};

const TEXT_LIMIT = 2048;
const INCOMPLETE = "…[truncated]";

function cappedText(text: string, editable: boolean): string {
  if (!text || !editable || JSON.stringify(text).length <= TEXT_LIMIT) return text;
  let kept = "", used = 0;
  for (const [token] of text.matchAll(/\[(?:REDACTED:[^\]]*|redacted \d+)\]|⟦\d+⟧|([\uE000-\uF8FF])\1|./gsu)) {
    const escaped = JSON.stringify(token).slice(1, -1);
    if (used + escaped.length + INCOMPLETE.length + 2 > TEXT_LIMIT) break;
    kept += token;
    used += escaped.length;
  }
  return `${kept}${INCOMPLETE}`;
}

const element = (e: DeviceScreenElement): DeviceScreenElement => Object.fromEntries(
  Object.entries(e).filter(([, v]) => (Array.isArray(v) ? true : v !== undefined && v !== "")),
) as DeviceScreenElement;

const screen = (app: string | undefined, title: string | undefined, elements: DeviceScreenElement[]): DeviceScreen => ({
  ...(app ? { app } : {}),
  ...(title ? { title } : {}),
  elements,
});

export function androidDeviceScreenNodes(
  nodes: readonly StructuredNode[],
  opts: Pick<DeviceScreenOptions, "only" | "verbosity"> = {},
): StructuredNode[] {
  const only = opts.only ?? "all";
  const filtered = only === "all" ? nodes.slice() : filterByType(nodes, only);
  return opts.verbosity === "compact" ? filtered.filter(isInteractive) : filtered;
}

export function androidDeviceScreen(nodes: readonly StructuredNode[], opts: DeviceScreenOptions = {}): DeviceScreen {
  const rendered = androidDeviceScreenNodes(nodes, opts);
  return screen(opts.app, opts.title, rendered.map((n) => {
    const editable = isEditable(n);
    return element({
      type: shortClass(n.class_name),
      text: cappedText(n.text ? sanitizeForPrompt(n.text) : "", editable),
      desc: cappedText(n.content_desc ? sanitizeForPrompt(n.content_desc) : "", editable),
      res: n.resource_id ? shortId(n.resource_id) : "",
      box: [n.bounds.left, n.bounds.top, n.bounds.right, n.bounds.bottom],
      ...(n.flags.checked === true ? { checked: true as const } : {}),
      ...(n.flags.selected === true ? { selected: true as const } : {}),
      ...(n.flags.enabled === false && isActionable(n) ? { disabled: true as const } : {}),
      ...(n.flags.focused === true ? { focused: true as const } : {}),
      ...(n.range ? { value: String(n.range.current) } : {}),
    });
  }));
}

export function iosDeviceScreen(tree: string): DeviceScreen {
  const { nodes } = parseTree(tree);
  const app = iosAppOf(tree);
  const lines = tree.split("\n");
  return screen(app.label || app.bundle, headingOf(tree), nodes.map((n) => {
    const label = n.label ?? "", value = n.val ?? "";
    const passive = n.cls === "StaticText";
    const text = passive ? (label || value) : "";
    return element({
      type: n.cls,
      text,
      desc: passive ? "" : label,
      res: n.rid,
      ...(n.b ? { box: n.b } : {}),
      ...iosMarkers(lines[n.line] ?? ""),
      ...(value && value !== text && value !== label ? { value } : {}),
    });
  }));
}

function iosMarkers(line: string): Pick<DeviceScreenElement, "selected" | "disabled" | "focused"> {
  const tail = /(?:, (?:Selected|Disabled|Keyboard Focused|Focused))+$/.exec(line.trim())?.[0] ?? "";
  return {
    ...(tail.includes("Selected") ? { selected: true as const } : {}),
    ...(tail.includes("Disabled") ? { disabled: true as const } : {}),
    ...(tail.includes("Focused") ? { focused: true as const } : {}),
  };
}
