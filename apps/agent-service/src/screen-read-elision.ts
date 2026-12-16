import { CHAIN_READS_NOT_KEPT, CHAIN_UI_STATE_PREFIX } from "@lusor/local/chain-target";
import type { ContextEvent } from "@earendil-works/pi-coding-agent";

type AgentMessage = ContextEvent["messages"][number];

export const SCREEN_READ_KEEP = 2;
export const SCREEN_READ_BLOCK = 8;

const READ_START = "iOS UI state:\n";
const READ_END = "</accessibility_tree>";

export interface ElisionResult {
  messages: AgentMessage[];
  elided: number;
  charsSaved: number;
}

interface Span { message: number; part: number; start: number; end: number }

function appAndTitle(body: string): string {
  const open = body.indexOf("{");
  const close = body.indexOf("\n\n<accessibility_tree>");
  if (open >= 0 && close > open) {
    try {
      const ctx = JSON.parse(body.slice(open, close)) as { phone_state?: unknown };
      const state = ctx.phone_state;
      if (state && typeof state === "object") {
        const rec = state as Record<string, unknown>;
        const pick = (...keys: string[]) => {
          for (const k of keys) {
            const v = rec[k];
            if (typeof v === "string" && v.trim()) return v.trim().slice(0, 60).replace(/\s+/g, " ");
          }
          return undefined;
        };
        const label = [pick("app_name", "currentApp", "app", "bundle_id", "bundleId", "bundle"), pick("title", "screen_title", "window_title")]
          .filter(Boolean).join("/");
        if (label) return label;
      }
    } catch {  }
  }
  return "unknown screen";
}

const FRAME_SOURCE = String.raw`\{\{[^}]*\}, \{[^}]*\}\}|\[-?\d+,-?\d+\]\[-?\d+,-?\d+\]`;
const ELEMENT = new RegExp(String.raw`^(?:\[\d+\])?( *)(\w+)(?:, (${FRAME_SOURCE}))?((?:, (?:identifier|label|value|placeholderValue): .*)?)$`);
const FIELD = /, (identifier|label|value|placeholderValue): /;

function focusedText(block: string): string | undefined {
  const open = block.indexOf("{");
  const close = block.indexOf("\n\n<accessibility_tree>");
  if (open < 0 || close <= open) return undefined;
  try {
    const focused = (JSON.parse(block.slice(open, close)) as { phone_state?: { focusedElement?: unknown } }).phone_state?.focusedElement;
    if (!focused || typeof focused !== "object") return undefined;
    const rec = focused as Record<string, unknown>;
    for (const k of ["text", "value", "label"]) if (typeof rec[k] === "string" && (rec[k] as string).trim()) return (rec[k] as string).trim();
  } catch {  }
  return undefined;
}

function unquote(raw: string): string {
  const v = raw.trim();
  if (!v.startsWith("'")) return v;
  const close = v.lastIndexOf("'");
  if (close <= 0) return v;
  const trait = v.slice(close + 1).replace(/^,\s*/, "");
  return trait ? `${v.substring(1, close)}, ${trait}` : v.substring(1, close);
}

const ROW = "—";

function digest(block: string): { elements: number; text: string } {
  const items: Array<{ depth: number; text: string | null }> = [];
  let indexed = 0;
  for (const line of block.split("\n")) {
    const m = ELEMENT.exec(line);
    if (!m || (!m[4] && !m[3])) continue;
    if (line.startsWith("[")) indexed++;
    if (m[2] === "Key") continue;
    const fields = m[4]!.split(FIELD);
    const values: string[] = [];
    for (let i = 1; i + 1 < fields.length; i += 2) {
      if (fields[i] === "identifier") continue;
      const v = unquote(fields[i + 1]!);
      if (v && !values.includes(v)) values.push(v);
    }
    items.push({ depth: m[1]!.length, text: values.length ? values.join(" · ") : null });
  }
  const out: string[] = [];
  const focused = focusedText(block);
  if (focused) out.push(`focused field: ${focused}`);
  items.forEach((it, i) => {
    let line: string;
    if (it.text === null) {
      if (!((items[i + 1]?.depth ?? -1) > it.depth)) return;
      line = ROW;
    } else {
      line = it.depth > 3 ? `  ${it.text}` : it.text;
    }
    if (out.length && out[out.length - 1] === line) return;
    if (line === ROW && !out.length) return;
    out.push(line);
  });
  const elements = indexed || items.length;
  return { elements, text: out.join("\n") };
}

function stub(block: string): string {
  const d = digest(block);
  const head = `[earlier screen read elided: ${appAndTitle(block)}, ${d.elements} elements; its [N] indices are stale, use the latest read`;
  return d.text ? `${head}. Its visible text:]\n${d.text}` : `${head}]`;
}

const CHAIN_HEADER = new RegExp(`^${CHAIN_UI_STATE_PREFIX}read at step \\[\\d+/\\d+\\] get_ui_state[^\\n]*:\\n`, "gm");
const CHAIN_BOUNDARY = new RegExp(
  `\\n\\n(?:${CHAIN_UI_STATE_PREFIX}|${CHAIN_READS_NOT_KEPT}|iOS UI state:|(?:All \\d+ steps|The \\d+ steps? above) already ran)`, "g");

function spansIn(text: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const h of text.matchAll(CHAIN_HEADER)) {
    const start = h.index! + h[0].length;
    CHAIN_BOUNDARY.lastIndex = start;
    out.push([start, CHAIN_BOUNDARY.exec(text)?.index ?? text.length]);
  }
  let prevStop = 0;
  for (let end = text.indexOf(READ_END); end >= 0; end = text.indexOf(READ_END, prevStop)) {
    const stop = end + READ_END.length;
    const start = text.lastIndexOf(READ_START, end);
    const floor = prevStop;
    prevStop = stop;
    if (start < floor) continue;
    if (out.some(([a, b]) => start >= a && stop <= b)) continue;
    out.push([start, stop]);
  }
  return out.sort((x, y) => x[0] - y[0]);
}

export function elideScreenReads(
  messages: AgentMessage[],
  keep = SCREEN_READ_KEEP,
  block = SCREEN_READ_BLOCK,
): ElisionResult {
  let lastAssistant = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if ((messages[i] as { role?: string }).role === "assistant") { lastAssistant = i; break; }
  }
  const spans: Span[] = [];
  for (let m = 0; m < messages.length; m++) {
    const msg = messages[m] as { role?: string; content?: unknown };
    if (msg.role !== "toolResult" || !Array.isArray(msg.content)) continue;
    for (let p = 0; p < msg.content.length; p++) {
      const part = msg.content[p] as { type?: string; text?: unknown };
      if (part.type !== "text" || typeof part.text !== "string") continue;
      for (const [start, end] of spansIn(part.text)) spans.push({ message: m, part: p, start, end });
    }
  }
  const pending = spans.filter((s) => s.message > lastAssistant).length;
  const settled = spans.length - pending;
  const elideCount = Math.max(0, Math.floor((settled + pending - Math.max(keep, pending)) / block) * block);
  const target = Math.min(elideCount, settled);
  if (target <= 0) return { messages, elided: 0, charsSaved: 0 };

  const byMessage = new Map<number, Span[]>();
  for (const s of spans.slice(0, target)) (byMessage.get(s.message) ?? byMessage.set(s.message, []).get(s.message)!).push(s);

  let charsSaved = 0;
  const next = messages.slice();
  for (const [m, list] of byMessage) {
    const msg = messages[m] as { content: Array<{ type?: string; text?: string }> };
    const content = msg.content.slice();
    const byPart = new Map<number, Span[]>();
    for (const s of list) (byPart.get(s.part) ?? byPart.set(s.part, []).get(s.part)!).push(s);
    for (const [p, ps] of byPart) {
      let text = content[p]!.text as string;
      for (const s of ps.sort((a, b) => b.start - a.start)) {
        const replacement = stub(text.slice(s.start, s.end));
        charsSaved += s.end - s.start - replacement.length;
        text = text.slice(0, s.start) + replacement + text.slice(s.end);
      }
      content[p] = { ...content[p]!, text };
    }
    next[m] = { ...(msg as object), content } as AgentMessage;
  }
  return { messages: next, elided: target, charsSaved };
}
