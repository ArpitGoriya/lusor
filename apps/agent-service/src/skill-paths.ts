import * as path from "node:path";

const SKILL_SCHEME = "skill://";

const NAME = /^[a-z0-9][a-z0-9-]*$/;

export const isSkillUri = (p: string): boolean => p.startsWith(SKILL_SCHEME);

export function virtualizeSkillsBlock(xml: string): string {
  return xml.replace(/ *<skill>[\s\S]*?<\/skill>\n?/g, (block) => {
    const name = /<name>([^<]*)<\/name>/.exec(block)?.[1];
    const file = /<location>([^<]*)<\/location>/.exec(block)?.[1];
    if (name === undefined || file === undefined || !NAME.test(name)) return "";
    const base = path.posix.basename(file.replace(/\\/g, "/")).replace(/[^A-Za-z0-9._-]/g, "") || "SKILL.md";
    return block.replace(/<location>[^<]*<\/location>/, `<location>${SKILL_SCHEME}${name}/${base}</location>`);
  });
}

export const promptAsWritten = (session: { prompt(text: string, options?: { expandPromptTemplates?: boolean }): Promise<void> }, text: string): Promise<void> =>
  session.prompt(text, { expandPromptTemplates: false });

export function resolveSkillUri(uri: string, skillDirs: ReadonlyMap<string, string>): string | null {
  const m = /^skill:\/\/([^/]+)\/([\s\S]*)$/.exec(uri);
  if (!m) return null;
  const dir = skillDirs.get(m[1]!);
  const rel = m[2]!;
  if (dir === undefined || rel === "" || rel.includes("\\") || rel.includes("\0") || rel.includes("%")) return null;
  const parts = rel.split("/");
  if (parts.some((s) => s === "" || s === "." || s === "..")) return null;
  return path.join(dir, ...parts);
}
