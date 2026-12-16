interface SkillContextEntry {
  slug: string;
  title: string;
  content: string;
}

const MAX_SKILLS_PER_TURN = 5;
const MAX_SKILL_BYTES = 16 * 1024;
const MAX_SKILL_TOTAL_BYTES = 48 * 1024;
const TRUNCATION_MARKER = "\n[skill content truncated]";

const MIN_USEFUL_SLICE_BYTES = 256;

function fitToBudget(text: string, budget: number): string | null {
  const bytes = Buffer.from(text, "utf8");
  if (bytes.length <= budget) return text;
  const markerBytes = Buffer.byteLength(TRUNCATION_MARKER, "utf8");
  if (budget < markerBytes + MIN_USEFUL_SLICE_BYTES) return null;
  let keep = budget - markerBytes;
  while (keep > 0 && (bytes[keep]! & 0xc0) === 0x80) keep--;
  return bytes.subarray(0, keep).toString("utf8") + TRUNCATION_MARKER;
}

function normalizeSkillContext(raw: unknown): SkillContextEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SkillContextEntry[] = [];
  let total = 0;
  for (const item of raw) {
    if (out.length >= MAX_SKILLS_PER_TURN) break;
    if (!item || typeof item !== "object") continue;
    const { slug, title, content } = item as Record<string, unknown>;
    if (typeof slug !== "string" || typeof title !== "string" || typeof content !== "string") continue;
    if (!slug || seen.has(slug)) continue;
    const remaining = MAX_SKILL_TOTAL_BYTES - total;
    if (remaining <= 0) break;
    const capped = fitToBudget(content, Math.min(MAX_SKILL_BYTES, remaining));
    if (capped === null) continue;
    seen.add(slug);
    total += Buffer.byteLength(capped, "utf8");
    out.push({ slug, title, content: capped });
  }
  return out;
}

function formatSkillBlock(skill: SkillContextEntry): string {
  return `=== Skill: ${skill.title} (@skill:${skill.slug}) ===\n${skill.content}`;
}

export function skillBlocks(raw: unknown): string {
  return normalizeSkillContext(raw).map(formatSkillBlock).join("\n\n");
}

export function withSkillContext(message: string, raw: unknown): string {
  const blocks = skillBlocks(raw);
  return blocks ? `${message}\n\n${blocks}` : message;
}

export function appliedSkillRefs(raw: unknown): Array<{ slug: string; title: string }> {
  return normalizeSkillContext(raw).map(({ slug, title }) => ({ slug, title }));
}
