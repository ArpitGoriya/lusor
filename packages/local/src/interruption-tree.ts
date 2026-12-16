import { cut, parseTree } from "./element-ids.js";
import type { InterruptionSeen } from "./interruption.js";
import { DISMISS_LABEL } from "./ios-rows.js";

/** A popup a tree declares: its own words and its choices, each with its tap point in the read's units. Read mode tree only:
 *  with the screen checker in the loop the checker judges interruptions (interruption.ts). */
export interface Popup { texts: string[]; choices: Array<{ label: string; x: number; y: number }> }

export function declaredDialog(tree: string): Array<{ key: string; label: string; x: number; y: number }> | null {
  const { nodes } = parseTree(tree);
  const d = nodes.findIndex((n) => /Dialog$/.test(n.cls) || ["parentPanel", "alertTitle", "buttonPanel"].includes(n.rid));
  if (d < 0) return null;
  const root = /Dialog$/.test(nodes[d]!.cls) ? d : nodes[d]!.parent >= 0 ? nodes[d]!.parent : d;
  const under = (i: number): boolean => { for (let k = i; k >= 0; k = nodes[k]!.parent) if (k === root) return true; return false; };
  const out: Array<{ key: string; label: string; x: number; y: number }> = [];
  nodes.forEach((n, i) => {
    if (n.index === null || !n.b || !under(i)) return;
    let label = n.text.trim();
    if (!label) for (const k of n.kids) { label = nodes[k]!.text.trim(); if (label) break; }
    if (label) out.push({ key: `b${out.length + 1}`, label: cut(label, 60, ""), x: Math.round((n.b[0] + n.b[2]) / 2), y: Math.round((n.b[1] + n.b[3]) / 2) });
  });
  return out;
}

const NEVER_PRESS = /\b(?:allow(?: once| all| full access| while using(?: the)? app)?|always allow|continue|sign in|log in|sign up|log out|sign out|buy|purchase|subscribe|unsubscribe|pay|delete|remove|erase|reset|discard|report|block|close account|delete account|confirm|accept|agree|yes|turn on|enable|open|install|update|upgrade|settings|go to settings|learn more|try again|retry|rate|share|send|download|join|start(?: free trial)?|try (?:it )?(?:for )?free|stop session|stop sharing)\b/i;
const SIGN_IN = /\b(?:sign[\s-]?in|log[\s-]?in|apple account|apple id|password|passcode|face id|touch id|verification code|two[\s-]factor)\b/i;
const PAYMENT = /\b(?:pay(?:ment)?|purchase|buy|subscri\w*|price|trial|in-app)\b|[$€£]\s?\d/i;

const words = (t: string) => t.replace(/[\s.:!]+$/u, "").replace(/\s+/gu, " ").trim();

function popupName(p: Popup): string {
  const text = cut(p.texts.join(" ").replace(/\s+/gu, " ").trim(), 120);
  const choices = p.choices.map((c) => JSON.stringify(c.label)).join(", ");
  return `a popup (${text ? `${JSON.stringify(text)}; ` : ""}${choices ? `choices ${choices}` : "no choice"})`;
}

/** A declared popup's close choice, refused when it asks to sign in, is about a payment, or its words act. */
export function treeInterruption(p: Popup): InterruptionSeen {
  const name = popupName(p);
  const all = [...p.texts, ...p.choices.map((c) => c.label)].join(" ");
  if (SIGN_IN.test(all)) return { name, press: null, refused: "asks to sign in or prove who the user is" };
  if (PAYMENT.test(all)) return { name, press: null, refused: "is about a payment" };
  const close = p.choices.find((c) => DISMISS_LABEL.test(c.label));
  if (!close) return { name, press: null, refused: p.choices.length ? "offers no choice that closes it" : "shows no choice to press" };
  if (NEVER_PRESS.test(close.label) && !DISMISS_LABEL.test(close.label)) return { name, press: null, refused: "has a close choice whose words say a press would act" };
  return { name, press: close };
}

export function androidTreePopup(tree: string, k = 1): Popup | null {
  const buttons = declaredDialog(tree);
  if (!buttons) return null;
  const texts = parseTree(tree).nodes.filter((n) => /^(?:alertTitle|message)$/.test(n.rid.replace(/^.*[/:]/, "")) && n.text.trim()).map((n) => words(n.text));
  return { texts, choices: buttons.map((b) => ({ label: words(b.label), x: Math.round(b.x / k), y: Math.round(b.y / k) })) };
}
