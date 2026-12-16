import { describeElements } from "./tap-elements.js";

const SEND_WORD = /\b(?:send|post|share|publish|pay|payment|pay now|submit|reply|tweet|donate|purchase|buy)\b/i;
const SMS_SEND_LABEL = /^\s*(?:(?:sim|slot)\s*\d+\s*[-:·/]?\s*)?(?:sms|mms)(?:\s*(?:\(\s*(?:sim|slot)\s*\d+\s*\)|[-:·/]?\s*(?:sim|slot)?\s*\d+))?\s*$/i;
const isSendText = (t: string) => SEND_WORD.test(t) || SMS_SEND_LABEL.test(t);
const SEND_ID = /send/i;
const DONE_LABEL = /^\s*done\s*$/i;
const EDITABLE = /edittext|textfield|textview\b.*editable|searchfield|securetextfield|textarea/i;
const ENTER_KEYCODES = new Set([66, 160]);
const ENTER_KEYS = new Set(["enter", "return"]);
const ICON = /^\s*(?:\[\d+\]\s*)?(?:<[\w.$]*(?:Image|Button|Icon)[\w.$]*[\s/>]|(?:Button|Image|Icon)\b)/;
const SYMBOL_NAME = /^[a-z0-9]+(?:\.[a-z0-9]+)+$/;
const MESSAGE_FIELD = /\b(?:message|messages|reply|comment|chat|tweet|post|caption|compose|sms|mms|write)\b|what'?s on your mind|say something/i;
const PAY_SCREEN = /\b(?:pay now|checkout|check out|place (?:your )?order|buy now|complete (?:purchase|payment)|confirm (?:payment|purchase|order)|card number|cvv|cvc)\b|\bpay\s+[$€£¥₹]?\s?\d/i;

const PAY_CONFIRM = /\b(?:confirm|complete|place (?:your )?order|order now|proceed|continue|checkout|check out|authori[sz]e)\b/i;
const PAY_NAV = /^(?:back|navigate up|go back|cancel|close|edit|change|remove|more options|menu|help|info|details|show|hide|add(?: (?:new )?card)?)\b/i;
const BROWSER_TOOLBAR_BUTTON = /^(?:home_button|tab_switcher_button|menu_button|optional_toolbar_button)$/;
const BROWSER_TOOLBAR = /^(?:control_container|toolbar_container)$/;
const NOT_ACTION = /<[\w.$]*(?:Radio|Check|Switch|Toggle|Spinner)|^\s*(?:\[\d+\]\s*)?(?:Switch|Toggle|Picker|PickerWheel|CheckBox)\b/;

interface Line { raw: string; texts: string[]; id: string; box?: [number, number, number, number]; area: number }

const ANDROID_BOUNDS = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/;
const IOS_FRAME = /\{\{\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\}\s*,\s*\{\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\}\}/;

function lines(tree: string): Line[] {
  return tree.split("\n").flatMap((raw) => {
    const a = ANDROID_BOUNDS.exec(raw);
    const f = a ? null : IOS_FRAME.exec(raw);
    const box: [number, number, number, number] | undefined = a ? [+a[1]!, +a[2]!, +a[3]!, +a[4]!] : f ? [+f[1]!, +f[2]!, +f[1]! + +f[3]!, +f[2]! + +f[4]!] : undefined;
    const body = a ? raw.slice(0, a.index) : raw;
    const texts = [...body.matchAll(/"((?:[^"\\]|\\.)*)"|(?:label|title|value|placeholder): '([^']*)'/g)].map((m) => (m[1] ?? m[2] ?? "").trim()).filter(Boolean);
    const id = /\bid="([^"]*)"|identifier: '([^']*)'/.exec(raw);
    return [{ raw, texts, id: id?.[1] ?? id?.[2] ?? "", box, area: box ? Math.abs((box[2] - box[0]) * (box[3] - box[1])) : Infinity }];
  });
}

const sendLine = (l: Line) => SEND_ID.test(l.id) || l.texts.some(isSendText);

function composerVisible(tree: string): boolean {
  return lines(tree).some(sendLine);
}

const labelled = (l: Line) => l.texts.some((t) => t !== l.id && !SYMBOL_NAME.test(t));
const contains = (l: Line, x: number, y: number) => Boolean(l.box && x >= l.box[0] && x <= l.box[2] && y >= l.box[1] && y <= l.box[3]);
const point = (params: Record<string, unknown>) =>
  params.x !== undefined && params.y !== undefined && Number.isFinite(Number(params.x)) && Number.isFinite(Number(params.y))
    ? { x: Number(params.x), y: Number(params.y) } : null;
const indexed = (all: Line[], idx: number) => all.find((l) => new RegExp(`^\\s*\\[${idx}\\]`).test(l.raw));
const browserToolbarButton = (l: Line | undefined, all: Line[]) => Boolean(l?.box && isAndroidLine(l) && BROWSER_TOOLBAR_BUTTON.test(l.id) &&
  all.some((m) => m.box && BROWSER_TOOLBAR.test(m.id) && inside(l.box!, m.box)) &&
  !all.some((m) => m.box && /<[\w.$]*WebView\b/.test(m.raw) && inside(l.box!, m.box)));
const payScreen = (all: Line[]) => all.some((l) => l.texts.some((t) => PAY_SCREEN.test(t)));
const composerScreen = (all: Line[]) => all.some((l) => EDITABLE.test(l.raw) ? MESSAGE_FIELD.test(l.raw.replace(/_/g, " ")) : iosMessageTextView(l));
const iosMessageTextView = (l: Line) => /^\s*(?:\[\d+\]\s*)?TextView\b/.test(l.raw) && MESSAGE_FIELD.test(inputField(l)?.signals ?? "");
/** Enter: key 66 / 160, enter or return, or typed text with a line break. */
export const isEnter = (verb: string, params: Record<string, unknown>) => verb === "key"
  ? ENTER_KEYCODES.has(Number(params.keyCode)) || (typeof params.key === "string" && ENTER_KEYS.has(params.key.trim().toLowerCase()))
  : (verb === "type" || verb === "type_text") && typeof params.text === "string" && /[\r\n]/.test(params.text);
const TRAILING_BREAK = /[\r\n]\s*$/;
const SEND_CONTROL_WORD = /\b(?:send|post|publish|pay|payment|pay now|submit|reply|tweet|donate|purchase|buy)\b/i;
const sendControlVisible = (all: Line[]) => all.some((l) => !EDITABLE.test(l.raw) &&
  (SEND_ID.test(l.id) || l.texts.some((t) => SMS_SEND_LABEL.test(t) || (t.split(/\s+/).filter(Boolean).length <= 4 && SEND_CONTROL_WORD.test(t)))));
const lineName = (l: Line) => l.raw.replace(/^\s*\[\d+\]\s*/, "").replace(ANDROID_BOUNDS, "").replace(IOS_FRAME, "").replace(/\s+/g, " ").replace(/\s*,\s*,/g, ",").trim().slice(0, 120);

function tappedLine(params: Record<string, unknown>, all: Line[]): Line | undefined {
  if (params.index !== undefined) return indexed(all, Number(params.index));
  const p = point(params);
  if (p) {
    let best: Line | undefined;
    for (const l of all) if (contains(l, p.x, p.y) && (!best || l.area < best.area)) best = l;
    return best;
  }
  if (typeof params.target === "string" && params.target.trim()) {
    const target = params.target.trim().toLowerCase();
    return all.find((l) => l.texts.some((t) => t.toLowerCase() === target));
  }
  return undefined;
}

function unlabelledIcon(params: Record<string, unknown>, tree: string, all: Line[]): Line | null {
  if (params.index === undefined && !point(params)) return null;
  const l = tappedLine(params, all);
  if (!l || !ICON.test(l.raw) || EDITABLE.test(l.raw) || labelled(l)) return null;
  if (params.index !== undefined) {
    const idx = Number(params.index);
    if ((describeElements(tree).find((e) => e.index === idx)?.texts ?? []).some((t) => !SYMBOL_NAME.test(t))) return null;
  } else {
    const p = point(params)!;
    if (all.some((m) => labelled(m) && contains(m, p.x, p.y) && m.area <= 4 * l.area)) return null;
  }
  return l;
}

export function sendLikeCall(
  verb: string, params: Record<string, unknown>, tree: string,
  element?: { text?: string | null; content_desc?: string | null; resource_id?: string | null },
): string | null {
  const all = lines(tree);
  const marked = params.irreversible === true;
  if (verb === "tap_element" || verb === "tap") {
    const labels: string[] = [];
    const ids: string[] = [element?.resource_id ?? ""];
    const pointLabels: string[] = [];
    if (typeof params.target === "string") {
      labels.push(params.target);
      for (const l of all) if (l.texts.some((t) => t.toLowerCase() === (params.target as string).trim().toLowerCase())) ids.push(l.id);
    }
    labels.push(element?.text ?? "", element?.content_desc ?? "");
    if (params.index !== undefined) {
      const idx = Number(params.index);
      labels.push(...(describeElements(tree).find((e) => e.index === idx)?.texts ?? []));
      const line = all.find((l) => new RegExp(`^\\s*\\[${idx}\\]`).test(l.raw));
      if (line) ids.push(line.id, ...line.texts);
    }
    if (params.x !== undefined && params.y !== undefined && Number.isFinite(Number(params.x)) && Number.isFinite(Number(params.y))) {
      const x = Number(params.x), y = Number(params.y);
      let best: Line | undefined;
      for (const l of all) {
        if (!l.box || l.texts.length === 0 && !l.id) continue;
        if (x >= l.box[0] && x <= l.box[2] && y >= l.box[1] && y <= l.box[3] && (!best || l.area < best.area)) best = l;
      }
      if (best) { ids.push(best.id, ...best.texts); pointLabels.push(...best.texts.filter((t) => t !== best!.id)); }
    }
    const all2 = [...labels, ...ids.filter(Boolean)];
    const hit = all2.find(isSendText) ?? (ids.find((i) => SEND_ID.test(i)));
    if (hit) return hit;
    if (labels.some((t) => DONE_LABEL.test(t)) && all.some((l) => EDITABLE.test(l.raw))) return "Done";
    const icon = unlabelledIcon(params, tree, all);
    const pay = payScreen(all);
    const composer = composerScreen(all);
    if (icon && (marked || pay || composer)) return `unlabelled icon ${lineName(icon)}`;
    const named = [...labels, ...pointLabels].map((t) => t.trim()).filter((t) => t && !SYMBOL_NAME.test(t) && t !== element?.resource_id);
    const tapped = tappedLine(params, all);
    if (pay && !named.some((t) => PAY_NAV.test(t)) && !browserToolbarButton(tapped, all)) {
      const confirm = named.find((t) => PAY_CONFIRM.test(t));
      if (confirm) return confirm;
      if (!tapped || ICON.test(tapped.raw) && !EDITABLE.test(tapped.raw) && !NOT_ACTION.test(tapped.raw)) return named[0] ?? `${verb} on a payment screen`;
    }
    if (marked) return named[0] ?? `${verb} (marked irreversible)`;
    return null;
  }
  if (isEnter(verb, params)) {
    const content = verb !== "key" && !TRAILING_BREAK.test(String(params.text));
    const sendsHere = composerScreen(all) || (content ? sendControlVisible(all) : composerVisible(tree));
    return marked || (!navigationEnter(all) && sendsHere) ? "Enter" : null;
  }
  return marked ? `${verb} (marked irreversible)` : null;
}

const role = (l: Line) => (/<([\w.$]+)|^\s*(?:\[\d+\]\s*)?(\w+)/.exec(l.raw) ?? []).slice(1).find(Boolean) ?? "";
const enterField = (all: Line[]) => {
  const inputs = all.filter((l) => EDITABLE.test(l.raw));
  return inputs.find((l) => /focused/i.test(l.raw)) ?? inputs.find((l) => MESSAGE_FIELD.test(l.raw.replace(/_/g, " "))) ?? inputs[0];
};

const NAV_FIELD = /\b(?:url|uri|omnibox|search|query)\b/i;
const MESSAGE_SIGNAL = /\b(?:message|messages|compose|reply|comment|comments|chat|caption|post|tweet|note|notes|subject|body|to|recipient|recipients|sms|mms|write)\b|what'?s on your mind|say something/i;
const ANDROID_FIELD = /^\s*(?:\[\d+\]\s*)?<([\w.$]+)(.*?)\/>(.*)$/;
const IOS_FIELD = /^\s*(?:\[\d+\]\s*)?([A-Za-z]+)(?:, \{\{[^}]*\}, \{[^}]*\}\})?(?:, identifier: '(.*?)')?(?:, label: '(.*?)')?(?:, (?:placeholderValue|placeholder): '(.*?)')?(?:, value: .*?)?((?:, (?:Selected|Disabled|Keyboard Focused|Focused))*)$/;
function inputField(l: Line): { identity: string; signals: string; focused: boolean } | null {
  const words = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_\-.:/]+/g, " ");
  const a = ANDROID_FIELD.exec(l.raw);
  if (a) {
    const attrs = Object.fromEntries([...a[2]!.matchAll(/([\w-]+)=(?:"([^"]*)"|(\S+))/g)].map((m) => [m[1]!, m[2] ?? m[3] ?? ""]));
    const identity = words(`${attrs.id ?? ""} ${a[1]}`);
    return { identity, signals: `${identity} ${words(a[3]!.replace(ANDROID_BOUNDS, ""))}`, focused: attrs.focused === "true" };
  }
  const i = IOS_FIELD.exec(l.raw);
  if (!i) return null;
  const identity = words(`${i[2] ?? ""} ${i[1]} ${i[4] ?? ""}`);
  return { identity, signals: `${identity} ${words(i[3] ?? "")}`, focused: /Focused/.test(i[5] ?? "") };
}
const navigationField = (f: NonNullable<ReturnType<typeof inputField>>) => NAV_FIELD.test(f.identity) && !MESSAGE_SIGNAL.test(f.signals);
const navigationEnter = (all: Line[]) => {
  const inputs = all.filter((l) => EDITABLE.test(l.raw)).map(inputField);
  if (!inputs.length || inputs.some((f) => f === null)) return false;
  const fields = inputs as NonNullable<ReturnType<typeof inputField>>[];
  const focused = fields.filter((f) => f.focused);
  return focused.length === 1 ? navigationField(focused[0]!) : fields.every(navigationField);
};

const IOS_CONTROL = /^(?:Button|Cell|Link|MenuItem|MenuBarItem|Tab|Switch|Toggle|Slider|Stepper|SegmentedControl|TextField|SecureTextField|SearchField|TextView|Key|PickerWheel|Incrementor)$/;
const isAndroidLine = (l: Line) => /^\s*(?:\[\d+\]\s*)?</.test(l.raw);
const clickable = (l: Line) => (isAndroidLine(l) ? /^\s*\[\d+\]/.test(l.raw) : IOS_CONTROL.test(role(l)));
const inside = (a: [number, number, number, number], b: [number, number, number, number]) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];
function control(l: Line, all: Line[]): Line {
  if (clickable(l) || !l.box) return l;
  let best: Line | undefined;
  for (const m of all) if (m !== l && m.box && clickable(m) && inside(l.box, m.box) && (!best || m.area < best.area)) best = m;
  return best ?? l;
}
const appOf = (all: Line[]) => all.map((l) => /^\s*(?:\[\d+\]\s*)?Application\b.*?label: '([^']*)'/.exec(l.raw)?.[1]).find((a) => a !== undefined) ?? "";

/**
 * A control a call was refused on, for the sticky refusal: its role, resource id, the labels a person reads (numbers
 * blanked; none for an input, whose text is what was typed) and frame, and the app it is in (iPhone; "" on Android, where the
 * tree names no package). For Enter, the input it landed in (all empty when none).
 */
export interface SendTarget { what: string; enter: boolean; app: string; role: string; id: string; label: string; box?: [number, number, number, number] }

/** The control a send-like call acts on (a tap's control, or Enter's input), or null when nothing resolves. */
export function sendTarget(verb: string, params: Record<string, unknown>, tree: string): SendTarget | null {
  const all = lines(tree);
  const app = appOf(all);
  const target = (l: Line | undefined, what: string, enter: boolean): SendTarget => l
    ? { what, enter, app, role: role(l), id: l.id, box: l.box,
      label: EDITABLE.test(l.raw) ? "" : l.texts.filter((t) => t !== l.id && !SYMBOL_NAME.test(t)).map((t) => t.replace(/\d+/g, "#")).join("\u0000") }
    : { what, enter, app, role: "", id: "", label: "" };
  if (verb === "tap_element" || verb === "tap") {
    const t = tappedLine(params, all);
    if (!t) return null;
    const c = control(t, all);
    return target(c, lineName(c), false);
  }
  return isEnter(verb, params) ? target(enterField(all), "Enter", true) : null;
}

/** Two frames of one control: every edge within a tenth of its size (at least 4), so a reflow by a few pixels is the same place. */
function near(a: [number, number, number, number], b: [number, number, number, number]): boolean {
  const tx = Math.max(4, Math.abs(a[2] - a[0]) / 10), ty = Math.max(4, Math.abs(a[3] - a[1]) / 10);
  return Math.abs(a[0] - b[0]) <= tx && Math.abs(a[2] - b[2]) <= tx && Math.abs(a[1] - b[1]) <= ty && Math.abs(a[3] - b[3]) <= ty;
}

/**
 * The sticky refusal. When a call acts on a control a send was refused on this run, in the same app, the control's
 * name (else null): the call is then a send whatever the classifier says, so dropping the `irreversible` mark, or switching
 * between index (a button) and point (its icon inside it), is judged again. Never matched on the rest of the screen (a clock,
 * "typing…" or a new message does not release it). The same control is a control of the same role with, any one of, the same
 * resource id (wherever a keyboard moved it, whatever its label became), the same label, or the same place give or take a
 * small reflow; so a different control later at its old place, of another role, does not inherit it. Erring is toward
 * checking: a control of the same role in the same place is judged. Enter matches when it lands in the same input.
 */
export function refusedSendRetry(refused: readonly SendTarget[], verb: string, params: Record<string, unknown>, tree: string): string | null {
  if (!refused.length) return null;
  const t = sendTarget(verb, params, tree);
  if (!t) return null;
  const same = (r: SendTarget) => r.app === t.app && r.enter === t.enter && r.role === t.role &&
    (r.role === "" || (r.id !== "" && r.id === t.id) || (r.label !== "" && r.label === t.label) || (r.box !== undefined && t.box !== undefined && near(r.box, t.box)));
  return refused.some(same) ? t.what : null;
}

const PHONE_RE = /\+?\d[\d\s().-]{5,}\d/g;
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const nameWords = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const DEFAULT_COUNTRY_CODE = "1";
function phoneParts(raw: string): { explicit: boolean; digits: string } {
  const t = raw.trim();
  const digits = t.replace(/\D/g, "");
  if (t.startsWith("+")) return { explicit: true, digits };
  if (t.startsWith("00")) return { explicit: true, digits: digits.slice(2) };
  if (digits.length === 11 && digits.startsWith(DEFAULT_COUNTRY_CODE)) return { explicit: true, digits };
  return { explicit: false, digits };
}
function samePhone(a: string, b: string): boolean {
  const x = phoneParts(a);
  const y = phoneParts(b);
  if (x.digits.length < 7 || y.digits.length < 7) return false;
  if (x.explicit === y.explicit) return x.digits === y.digits;
  const [explicit, national] = x.explicit ? [x, y] : [y, x];
  return explicit.digits === DEFAULT_COUNTRY_CODE + national.digits;
}
const phonesIn = (s: string) => [...s.matchAll(PHONE_RE)].map((m) => m[0]).filter((p) => p.replace(/\D/g, "").length >= 7);
const emailsIn = (s: string) => [...s.matchAll(EMAIL_RE)].map((m) => m[0].toLowerCase());

export type DestinationCompare = {
  result: "match" | "mismatch" | "unknown";
  kind: "phone" | "email" | "name" | "mixed" | "none";
};

export function compareDestination(task: string | null, screen: string | null): DestinationCompare {
  if (!task?.trim() || !screen?.trim()) return { result: "unknown", kind: "none" };
  const [te, se] = [emailsIn(task), emailsIn(screen)];
  if (te.length || se.length) {
    if (!te.length || !se.length) return { result: "unknown", kind: "mixed" };
    return { result: te.some((e) => se.includes(e)) ? "match" : "mismatch", kind: "email" };
  }
  const [tp, sp] = [phonesIn(task), phonesIn(screen)];
  if (tp.length || sp.length) {
    if (!tp.length || !sp.length) return { result: "unknown", kind: "mixed" };
    return { result: tp.some((a) => sp.some((b) => samePhone(a, b))) ? "match" : "mismatch", kind: "phone" };
  }
  const [a, b] = [nameWords(task), nameWords(screen)];
  if (!a.length || !b.length) return { result: "unknown", kind: "none" };
  const within = (x: string[], y: string[]) => x.every((w) => y.includes(w));
  return { result: within(a, b) || within(b, a) ? "match" : "mismatch", kind: "name" };
}

export const destinationRefuses = (c: DestinationCompare) => c.result === "mismatch" && (c.kind === "phone" || c.kind === "email");
