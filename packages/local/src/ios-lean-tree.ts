/**
 * The leaner iPhone tree the model reads, a text transform of the indexed tree applied only to the model's copy.
 * A subtree identical to an earlier sibling's is left out, and each frame `{{x, y}, {w, h}}` is written `[x1,y1][x2,y2]`
 * in whole points. Nothing is renumbered, and unindexed lines are kept as they are.
 */

const LINE = /^\[(\d+)\]( +)(.*)$/;
const FRAME = String.raw`\{\{(-?[\d.]+), (-?[\d.]+)\}, \{(-?[\d.]+), (-?[\d.]+)\}\}`;
const OWN_FRAME = new RegExp(String.raw`^([A-Za-z]+), ${FRAME}`);

interface Node { idx: number; sp: number; depth: number; body: string; type: string; parent: Node | null; children: Node[]; sig?: string }
type Entry = { raw: string } | Node;

const iround = (v: number) => Math.floor(v + 0.5);

function parse(tree: string): Entry[] {
  const out: Entry[] = [];
  let stack: Node[] = [];
  for (const line of tree.split("\n")) {
    const m = LINE.exec(line);
    if (!m) {
      out.push({ raw: line });
      if (line.startsWith("Application") || line.startsWith("Window")) stack = [];
      continue;
    }
    const sp = m[2]!.length;
    const body = m[3]!;
    const node: Node = { idx: Number(m[1]), sp, depth: Math.floor((sp - 1) / 2), body, type: body.split(",")[0]!.split(" ")[0]!, parent: null, children: [] };
    while (stack.length && stack[stack.length - 1]!.depth >= node.depth) stack.pop();
    if (stack.length) {
      node.parent = stack[stack.length - 1]!;
      node.parent.children.push(node);
    }
    out.push(node);
    stack.push(node);
  }
  return out;
}

function sig(n: Node): string {
  return (n.sig ??= `${n.body}\u0001[${n.children.map(sig).join("\u0002")}]`);
}

const isNode = (e: Entry): e is Node => "body" in e;

export function leanIosTree(tree: string): string {
  const entries = parse(tree);
  const drop = new Set<Node>();
  const dropSubtree = (n: Node) => {
    const todo = [n];
    while (todo.length) {
      const x = todo.pop()!;
      if (drop.has(x)) continue;
      drop.add(x);
      todo.push(...x.children);
    }
  };
  const groups = new Map<Node | null, Node[]>();
  for (const e of entries) if (isNode(e)) (groups.get(e.parent) ?? groups.set(e.parent, []).get(e.parent)!).push(e);
  for (const siblings of groups.values()) {
    const seen = new Set<string>();
    for (const n of siblings) {
      const s = sig(n);
      if (seen.has(s)) dropSubtree(n);
      else seen.add(s);
    }
  }
  const lines: string[] = [];
  for (const e of entries) {
    if (!isNode(e)) { lines.push(e.raw); continue; }
    if (drop.has(e)) continue;
    const body = e.body
      .replace(OWN_FRAME, (_m, type: string, x: string, y: string, w: string, h: string) =>
        `${type}, [${iround(Number(x))},${iround(Number(y))}][${iround(Number(x) + Number(w))},${iround(Number(y) + Number(h))}]`);
    lines.push(`[${e.idx}]${" ".repeat(e.sp)}${body}`);
  }
  return lines.join("\n");
}
