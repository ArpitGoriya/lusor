import { parseTree, stripElementIds } from "./element-ids.js";
import { chainSteps, QUOTE, rawDecode, type Args, type Call } from "./typed-task.js";

const CHANGE_VERBS = new Set(("accept add append approve archive ask assign attach block book buy call cancel change clear close complete " +
  "contact copy create decline delete disable dm download duplicate edit email empty enable enter erase export " +
  "fill finish follow forward give hide import insert install invite like log make mark merge message move mute " +
  "notify order paste pay pin place post publish purchase put rate record reject remind remove rename reorder " +
  "replace reply request reschedule reset restore save schedule send set share sign star start stop submit " +
  "subscribe switch take tell text tick toggle transcribe turn tweet type unblock uninstall unpin unstar " +
  "unsubscribe update upload write").split(" "));
const TO_USER = new Set(["me", "us"]);
const CLAUSE_START = new Set([",", ";", ":", "(", "and", "then", "also", "please", "you", "me", "to", "or", "but", "&"]);
const ASKS = /^(?:what|what's|whats|which|how|when|when's|where|where's|who|who's|whom|whose|why|tell me|show me|let me know|find out|look up|count|give me)\b/i;
const ASKS_LATER = /[,;:]\s*(?:what|what's|which|how|who|whose|tell me|show me|let me know|find out)\b/i;

function questionOnly(task: string): boolean {
  const t = task.replace(new RegExp(QUOTE, "g"), " x ").trim();
  if (!t) return false;
  const sentences = t.split(/(?<=[.?!])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  if (!t.includes("?") && !sentences.some((s) => ASKS.test(s) || ASKS_LATER.test(s))) return false;
  for (const s of sentences) {
    const tokens = s.toLowerCase().match(/[a-z]+(?:'[a-z]+)?|[,;:(&]/g) ?? [];
    for (let i = 0; i < tokens.length; i++) {
      if ((i === 0 || CLAUSE_START.has(tokens[i - 1]!)) && CHANGE_VERBS.has(tokens[i]!) &&
        !(/^(?:tell|ask|text|message|email|give)$/.test(tokens[i]!) && TO_USER.has(tokens[i + 1] ?? ""))) return false;
    }
  }
  return true;
}

type Tree = ReturnType<typeof parseTree>;
type Node = Tree["nodes"][number];

const norm = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim().toLowerCase();

function screenOf(text: string): Tree | null {
  if (/not the current screen/.test(text)) return null;
  let t = text;
  const i = t.indexOf('{"snapshot_id"');
  if (i >= 0) {
    const o = rawDecode(t.slice(i)) as { elements?: unknown } | undefined;
    if (o && typeof o === "object" && typeof o.elements === "string") t = o.elements;
  }
  const heads = [...t.matchAll(/(?:^|\n)UI state\b/g)];
  if (heads.length > 1) t = t.slice(heads.at(-1)!.index!);
  const tree = parseTree(stripElementIds(t));
  return tree.nodes.length ? tree : null;
}

const editable = (n: Node, ios: boolean): boolean =>
  ios ? /^(?:TextField|TextView)$/.test(n.cls) : /EditText|AutoCompleteTextView|TextInput/.test(n.cls);
const SEARCH_ID = /search|query|filter|find|url|omnibox|address/i;
const SEARCH_HINT = /^(?:search|find|filter|type a url|search or type)\b/i;
const toggles = (n: Node, ios: boolean): boolean =>
  /\b(?:Checked|Unchecked)\b/.test(n.flags) || /CheckBox|Switch|RadioButton|ToggleButton|CompoundButton|CheckedTextView/.test(n.cls) ||
  (ios && /^(?:Switch|Toggle)$/.test(n.cls));

function inPicker(tree: Tree, n: Node): boolean {
  for (let p = n.parent; p >= 0; p = tree.nodes[p]!.parent) if (/Picker/.test(tree.nodes[p]!.cls)) return true;
  return /picker/i.test(n.rid);
}

const nestedControl = (tree: Tree, c: number): boolean => (tree.ios ? IOS_CONTROL.test(tree.nodes[c]!.cls) : tree.nodes[c]!.index !== null);

function ticks(tree: Tree, k: number): boolean {
  const ns = tree.nodes;
  if (/\b(?:drop-?down|expand|collapse|show|more)\b/i.test(wordsOf(tree, k))) return false;
  const walk = (j: number): boolean => toggles(ns[j]!, tree.ios) ||
    ns[j]!.kids.some((c) => !nestedControl(tree, c) && inside(ns[k]!.b, ns[c]!.b) && walk(c));
  return walk(k);
}

const IOS_CONTROL = /^(?:Button|Cell|Link|Switch|Slider|Stepper|TextField|SecureTextField|SearchField|SegmentedControl|PickerWheel|MenuItem)$/;
const inside = (o: Node["b"], b: Node["b"]): boolean =>
  !!o && !!b && b[0] >= o[0] - 1 && b[1] >= o[1] - 1 && b[2] <= o[2] + 1 && b[3] <= o[3] + 1;

function wordsOf(tree: Tree, k: number): string {
  const nodes = tree.nodes;
  const own = nodes[k]!.text.trim();
  if (/[\p{L}\p{N}]/u.test(own)) return own;
  const out: string[] = [];
  const walk = (j: number): void => {
    for (const c of nodes[j]!.kids) {
      if (nestedControl(tree, c) || !inside(nodes[k]!.b, nodes[c]!.b)) continue;
      const t = nodes[c]!.text.trim();
      if (/[\p{L}\p{N}]/u.test(t) && !out.includes(t)) out.push(t);
      walk(c);
    }
  };
  walk(k);
  return out.join(" ");
}

export class QuestionGuard {
  readonly applies: boolean;
  screen: Tree | null = null;
  private typed: string[] = [];
  private picker: { value: string; shown: string; fields: string[] } | null = null;
  private edited = false;
  private readonly refused = new Set<string>();

  constructor(readonly task: string) {
    this.applies = questionOnly(task);
  }

  private itemFields(tree: Tree): Node[] {
    return tree.nodes.filter((n) => {
      const v = norm(n.text);
      return editable(n, tree.ios) && v !== "" && !SEARCH_ID.test(n.rid) && !SEARCH_HINT.test(v) && !inPicker(tree, n) &&
        !this.typed.some((t) => t.includes(v) || v.includes(t));
    });
  }

  private target(tree: Tree | null, a: Args): { k: number; label: string } | null {
    if (!tree) return typeof a.target === "string" && a.target.trim() ? { k: -1, label: a.target.trim() } : null;
    const ns = tree.nodes;
    let k = -1;
    if (typeof a.index === "number") k = ns.findIndex((n) => n.index === a.index);
    else if (typeof a.x === "number" && typeof a.y === "number") {
      const x = a.x, y = a.y;
      let best = Infinity;
      ns.forEach((n, i) => {
        if (n.index === null || !n.b || x < n.b[0] || x > n.b[2] || y < n.b[1] || y > n.b[3]) return;
        const area = (n.b[2] - n.b[0]) * (n.b[3] - n.b[1]);
        if (area < best) { best = area; k = i; }
      });
    } else if (typeof a.target === "string" && a.target.trim()) {
      const want = norm(a.target);
      k = ns.findIndex((n) => n.index !== null && norm(wordsOf(tree, ns.indexOf(n))) === want);
      if (k < 0) return { k: -1, label: a.target.trim() };
    }
    return k < 0 ? null : { k, label: wordsOf(tree, k) };
  }

  private tapRefusal(tree: Tree | null, a: Args, picker: QuestionGuard["picker"]): Refusal | null {
    const t = this.target(tree, a);
    if (!t) return null;
    const label = t.label;
    if (picker && label && norm(label) !== picker.value && !NAVIGATION.test(norm(label))) {
      return { kind: "choice", label, value: picker.shown };
    }
    const onItem = !!tree && this.itemFields(tree).length > 0;
    if (tree && t.k >= 0 && (onItem || (a.toggle === true && !label)) && ticks(tree, t.k)) {
      return { kind: "toggle", label };
    }
    const w = norm(label).match(/[a-z]+/g) ?? [];
    if (w.length >= 1 && w.length <= 3 && (STRONG.has(w[0]!) || (this.edited && COMMIT.has(w[0]!))) &&
      w.slice(1).every((x) => OBJECT_WORDS.has(x))) {
      return { kind: "change", label };
    }
    return null;
  }

  private once(r: Refusal | null): Refusal | null {
    if (!r || this.refused.has(r.kind)) return null;
    this.refused.add(r.kind);
    return r;
  }

  check(call: Call): Refusal | null {
    this.unsettled = null;
    if (!this.applies) return null;
    const tree = this.screen;
    if (TAP.has(call.name)) return this.once(this.tapRefusal(tree, call.args, this.picker));
    if (call.name !== "chain") return null;
    const steps = chainSteps(call.args);
    let first = true;
    let opener: string | null = null;
    let backs = 0;
    for (const s of steps) {
      if (!TAP.has(s.name)) {
        backs = isBack(s) ? backs + 1 : 0;
        if (backs >= 2) opener = null;
        continue;
      }
      backs = 0;
      if (first) {
        first = false;
        const r = this.tapRefusal(tree, s.args, this.picker);
        if (r) return this.once(r);
        opener = tree ? this.openerValue(tree, s.args) : null;
        continue;
      }
      const label = typeof s.args.target === "string" ? s.args.target.trim() : "";
      if (!label) continue;
      if (opener && !NAVIGATION.test(norm(label)) && norm(label) !== norm(opener) &&
        !tree!.nodes.some((n, k) => norm(wordsOf(tree!, k)) === norm(label))) {
        return this.once({ kind: "choice", label, value: opener });
      }
      const r = this.tapRefusal(null, s.args, null);
      if (r) return this.once(r);
    }
    return null;
  }

  private openerValue(tree: Tree, a: Args): string | null {
    if (this.itemFields(tree).length === 0) return null;
    const t = this.target(tree, a);
    if (!t || t.k < 0) return null;
    const n = tree.nodes[t.k]!;
    if (editable(n, tree.ios) || ticks(tree, t.k)) return null;
    const v = t.label;
    return v && v.length <= 60 && !NAVIGATION.test(norm(v)) && !STRONG.has(norm(v).split(" ")[0]!) ? v : null;
  }

  observe(call: Call, result: string, before: Tree | null): void {
    const steps = call.name === "chain" ? chainSteps(call.args) : [call];
    const last = steps.at(-1)?.name ?? "";
    const after = call.name !== "chain" || /current screen AFTER the last step/.test(result) || /^(?:get_ui_state|screenshot)$/.test(last)
      ? screenOf(result) : null;
    if (call.name !== "chain") return this.advance([{ s: call, before }], after);
    const run = this.unsettled;
    this.unsettled = null;
    if (run) return this.advance(run, after);
    for (const s of steps) this.typedOn(s, before);
    this.settle(after, call.name);
    if (this.applies && steps.some((s) => TAP.has(s.name))) this.picker = null;
  }

  /**
   * A chain step about to run, on the live screen it is made on (null when the chain has not read it since its last device
   * step), judged as a single call. A read screen first settles every step run since the last one; without one, no step
   * settles or replaces them, whatever it is (a wait, a read, a key, a swipe, a type).
   */
  step(s: Call, liveScreen: string | null): Refusal | null {
    const now = liveScreen === null ? null : screenOf(liveScreen);
    const run = this.unsettled ?? [];
    if (now) this.advance(run.splice(0), now);
    this.unsettled = run;
    if (PASSIVE.has(s.name)) return null;
    const typing = s.name === "type" || s.name === "set_value";
    run.push({ s, before: now ?? (typing ? run.at(-1)?.before ?? this.screen : null) });
    return this.applies && TAP.has(s.name) ? this.once(this.tapRefusal(now, s.args, this.picker)) : null;
  }

  /** The step just judged was refused and the chain ended before it: it ran nothing. */
  stopped(): void {
    this.unsettled?.pop();
  }

  private unsettled: Ran[] | null = null;

  private typedOn(s: Call, before: Tree | null): void {
    if ((s.name !== "type" && s.name !== "set_value") || typeof s.args.text !== "string" || !norm(s.args.text)) return;
    if (before && this.itemFields(before).length) {
      const t = typeof s.args.index === "number" ? before.nodes.find((n) => n.index === s.args.index) : undefined;
      if (!t || this.itemFields(before).includes(t)) this.edited = true;
    }
    this.typed.push(norm(s.args.text));
  }

  private settle(after: Tree | null, name: string): void {
    if (after) this.screen = after;
    else if (!READ_ONLY.has(name)) this.screen = null;
    if (this.screen && !this.screen.nodes.some((n) => editable(n, this.screen!.ios))) this.edited = false;
  }

  private advance(ran: readonly Ran[], after: Tree | null): void {
    for (const r of ran) this.typedOn(r.s, r.before);
    const last = ran.at(-1);
    if (last) this.settle(after, last.s.name);
    else if (after) this.settle(after, "get_ui_state");
    if (!this.applies) return;
    const taps = ran.filter((r) => TAP.has(r.s.name));
    const p = this.picker;
    if (taps.length) this.picker = null;
    else if (p && after && (!after.nodes.some((n, k) => norm(wordsOf(after, k)) === p.value) ||
      after.nodes.some((n) => p.fields.includes(fieldKey(n, after.ios))))) this.picker = null;
    const opener = taps.at(-1);
    if (!opener?.before || !after) return;
    let backs = 0;
    for (const r of ran.slice(ran.indexOf(opener) + 1)) backs = isBack(r.s) ? backs + 1 : 0;
    if (backs >= 2) return;
    const before = opener.before;
    const shown = this.openerValue(before, opener.s.args);
    if (!shown) return;
    const fields = new Set(this.itemFields(before).map((n) => fieldKey(n, before.ios)));
    if (after.nodes.some((n) => fields.has(fieldKey(n, after.ios)))) return;
    const options = after.nodes.filter((n) => n.index !== null);
    if (options.length >= 2 && options.some((n) => norm(wordsOf(after, after.nodes.indexOf(n))) === norm(shown))) {
      this.picker = { value: norm(shown), shown, fields: [...fields] };
    }
  }
}

const fieldKey = (n: Node, ios: boolean): string => (editable(n, ios) ? `${n.cls}|${n.rid}|${norm(n.text)}` : "");

const isBack = (s: Call): boolean => s.name === "back" ||
  (s.name === "key" && (Number(s.args.keyCode) === 4 || /^(?:back|keycode_back)$/i.test(String(s.args.key ?? ""))));

interface Ran { s: Call; before: Tree | null }

const TAP = new Set(["tap_element", "tap"]);
const PASSIVE = new Set(["wait", "get_ui_state", "screenshot"]);
const READ_ONLY = new Set(["read", "calculate", "check_image", "request_human", "done", "fail", "think", "bank", "search_knowledge"]);
const NAVIGATION = /^(?:back|cancel|close|dismiss|discard|navigate up|go back|done|ok|more options|search)$/;
const STRONG = new Set(("archive delete disable duplicate empty enable install mark move post publish remove rename reset send star " +
  "submit trash turn uninstall unstar").split(" "));
const OBJECT_WORDS = new Set(("to as all the selected it this from on off now permanently note notes item items file files event " +
  "events task tasks folder folders list contact message draft changes done complete read unread notebook playlist").split(" "));
const COMMIT = new Set(["save", "update", "confirm", "ok", "done", "apply", "yes", "set", "change", "add", "create"]);

interface Refusal { kind: "choice" | "toggle" | "change"; label: string; value?: string }

const TAIL = "This task only asks a question, and answering it must change nothing.";
const AGAIN = "Only if the task does ask for this change, tap it again.";

export function questionRefusalText(r: Refusal): string {
  const what = r.label ? `"${r.label}"` : "this control";
  if (r.kind === "choice") {
    return `Not tapped: choosing ${what} would change the item that is open. The list you opened holds that item's own value ` +
      `("${r.value}"), so choosing another value edits or moves the item; it does not change what the app shows. ${TAIL} ` +
      "Go back without choosing, then reach what you need through the app's own navigation, such as its menu, folders, tabs or search. " + AGAIN;
  }
  if (r.kind === "toggle") {
    return `Not tapped: ${what} ticks or switches something, which changes the user's data or settings. ${TAIL} ` +
      "Open a record by its title to read it, and leave its checkboxes and switches as they are. " + AGAIN;
  }
  return `Not tapped: ${what} would change data (it saves, deletes, moves, sends or confirms something). ${TAIL} ` +
    "Go back or cancel instead. " + AGAIN;
}
