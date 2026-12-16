
const VALIDATION_HEAD = 'Validation failed for tool "';
const VALIDATION_ARGS = "\n\nReceived arguments:\n";
const JSON_CANDIDATES_MAX = 64;

function plainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function trailingJson(text: string): { at: number; value: unknown } | undefined {
  const last = text.at(-1);
  if (last !== "}" && last !== "]") return undefined;
  const open = last === "}" ? "{" : "[";
  const first = text.search(/\S/);
  let tried = 0;
  for (let at = text.indexOf(open); at >= 0 && tried < JSON_CANDIDATES_MAX; at = text.indexOf(open, at + 1)) {
    if (at !== first && text[at - 1] !== "\n" && !(text[at - 1] === " " && text[at - 2] === ":")) continue;
    tried++;
    try {
      const value: unknown = JSON.parse(text.slice(at));
      if (value && typeof value === "object") return { at, value };
    } catch {  }
  }
  return undefined;
}

export function splitToolResultText(text: string): { prose: string; json?: unknown } {
  if (text.startsWith(VALIDATION_HEAD)) {
    const at = text.indexOf(VALIDATION_ARGS);
    return { prose: at < 0 ? text : text.slice(0, at) };
  }
  const trimmed = text.trimEnd();
  const embedded = trailingJson(trimmed);
  if (!embedded) return { prose: text };
  const prose = trimmed.slice(0, embedded.at).replace(/(^|\n)[\w.-]+:[ \t]*$/, "").trimEnd();
  const error = plainObject(embedded.value) && typeof embedded.value.error === "string" ? embedded.value.error : "";
  return { prose: prose || error, json: embedded.value };
}

export function toolResultData(details: unknown, json: unknown): unknown {
  let structured = plainObject(details) && Object.keys(details).length > 0 ? details : undefined;
  const capture = structured?.capture;
  if (structured && plainObject(capture) && "elements" in capture) {
    const { elements: _tree, ...rest } = capture;
    structured = { ...structured, capture: rest };
  }
  if (json === undefined) return structured;
  if (!structured) return json;
  return plainObject(json) ? { ...structured, ...json } : { ...structured, json };
}
