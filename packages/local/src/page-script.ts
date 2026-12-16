const DATA_DOCUMENT = /^data:\s*(?:text\/html|application\/xhtml\+xml|image\/svg\+xml)\s*(?:[;,]|$)/i;
const SCRIPT_SCHEME = /^(javascript|vbscript):/i;
const CODE_MARK = /[;=().\"[\]{}`]|\+\+|--/;

function scriptUrlScheme(text: string): string | null {
  const lead = text.replace(/^[\u0000-\u0020\s]+/u, "");
  const url = lead.replace(/[\t\n\r]/g, "");
  if (DATA_DOCUMENT.test(url)) return "data";
  const m = url.match(SCRIPT_SCHEME);
  if (!m) return null;
  const rest = url.slice(m[0].length);
  const spaced = /\s/.test(lead.charAt(lead.indexOf(":") + 1));
  return !rest.trim() || !spaced || CODE_MARK.test(rest) ? m[1]!.toLowerCase() : null;
}

function enteredTexts(toolName: string, input: unknown): string[] {
  const a = input as { text?: unknown; steps?: unknown; between?: unknown; items?: unknown } | null;
  if (!a || typeof a !== "object") return [];
  if (toolName === "type" || toolName === "type_text") return typeof a.text === "string" ? [a.text] : [];
  if (toolName !== "chain") return [];
  const items = Array.isArray(a.items) ? a.items.filter((i): i is string => typeof i === "string") : [];
  const steps = [a.steps, a.between].flatMap((s) => (Array.isArray(s) ? s : [])) as Array<{ verb?: unknown; params?: { text?: unknown } } | null>;
  return steps.flatMap((s) => {
    const t = s && (s.verb === "type" || s.verb === "type_text") ? s.params?.text : undefined;
    if (typeof t !== "string") return [];
    return t.includes("{item}") ? [t, ...items.map((i) => t.split("{item}").join(i))] : [t];
  });
}

export function pageScriptRefusal(toolName: string, input: unknown): string | null {
  for (const text of enteredTexts(toolName, input)) {
    const scheme = scriptUrlScheme(text);
    if (!scheme) continue;
    return `${toolName}: refused — the text is a ${scheme}: URL, which runs script inside the page. Nothing ran. ` +
      "Do the task the way a person would, through the screen (tap the page's controls, type into its fields, scroll, read it); " +
      "never run code in an app or page to get a task done.";
  }
  return null;
}
