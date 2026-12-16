interface Element {
  index: number;
  desc: string;
  texts: string[];
}

const ANDROID_TEXT = /\/>\s*"((?:[^"\\]|\\.)*)"/;
const HARNESS_TEXT = /"([^"]+)"|label: '([^']+)'/;
const ANDROID_TREE = /^\s*(?:\[\d+\]\s*)?<[A-Za-z][\w.$]*(?:\s[^<>]*)?\/>/m;

function isAndroidTree(tree: string): boolean {
  return ANDROID_TREE.test(tree);
}

function lineText(line: string, android: boolean, escaped = false): string | null {
  if (android && line.includes("/>")) {
    const text = line.match(ANDROID_TEXT)?.[1];
    if (!text) return null;
    if (escaped) { try { return JSON.parse(`"${text}"`); } catch {  } }
    return text;
  }
  const q = line.match(HARNESS_TEXT);
  return q ? (q[1] ?? q[2]) : null;
}

export function describeElements(tree: string, opts: { ids?: boolean } = {}): Element[] {
  const android = isAndroidTree(tree);
  const escaped = /^Text escapes:/m.test(tree);
  const lines = tree.split("\n");
  const indent = (l: string) => l.replace(/\[\d+\]/, "").match(/^\s*/)![0].length;
  const out: Element[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*\[(\d+)\]\s*(.*)$/);
    if (!m) continue;
    const base = indent(lines[i]);
    const texts: string[] = [];
    for (let j = i + 1; j < lines.length && texts.length < 6; j++) {
      if (/^\s*\[\d+\]/.test(lines[j]) || indent(lines[j]) <= base) break;
      const t = lineText(lines[j], android, escaped);
      if (t) texts.push(t);
    }
    let desc = m[2].trim().replace(/\s*\[\d+,\d+\]\[\d+,\d+\]/, "").replace(/\{\{[^}]*\}, \{[^}]*\}\},?\s*/, "")
      .replace(/^<([\w.$]+)\s([^>]*?)\/>/, (_m, tag: string, attrs: string) => {
        const id = opts.ids ? /\bid="([^"]+)"/.exec(attrs)?.[1] : undefined;
        return id ? `<${tag} id="${id}" />` : `<${tag} />`;
      });
    if (texts.length) desc += ` — contains: ${texts.map((t) => JSON.stringify(t)).join(", ")}`;
    const own = lineText(lines[i], android, escaped);
    out.push({ index: Number(m[1]), desc: desc.slice(0, 300), texts: own ? [own, ...texts] : texts });
  }
  return out;
}
