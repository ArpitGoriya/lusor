import {
  createReadToolDefinition,
  defineTool,
  detectSupportedImageMimeTypeFromFile,
} from "@earendil-works/pi-coding-agent";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { isSkillUri, resolveSkillUri } from "./skill-paths.js";

export async function createSessionReadTool(
  cwd: string,
  sessionEnv: Readonly<Record<string, string>>,
  skillDirs: ReadonlyMap<string, string> = new Map(),
) {
  const configuredRoots: string[] = JSON.parse(sessionEnv.MOBILE_USE_READ_ROOTS ?? "[]");
  const dirRoots: string[] = [];
  const fileRoots: string[] = [];
  for (const root of configuredRoots) {
    try {
      const real = await fs.realpath(root);
      const stat = await fs.stat(real);
      if (stat.isDirectory()) dirRoots.push(real);
      else if (stat.isFile()) fileRoots.push(real);
    } catch {
    }
  }

  const within = (file: string, root: string) =>
    file === root || file.startsWith(root.endsWith(path.sep) ? root : root + path.sep);
  const denied = () => new Error("read: path not permitted");

  async function guard(file: string): Promise<string> {
    const real = await fs.realpath(file);
    if (
      !(dirRoots.some((dirRoot) => within(real, dirRoot)) || fileRoots.some((fileRoot) => real === fileRoot)) ||
      ["/proc", "/dev", "/sys"].some((root) => within(real, root)) ||
      path.basename(real) === "session.jsonl" ||
      !(await fs.stat(real)).isFile()
    ) throw denied();
    return real;
  }

  async function permitted<T>(file: string, operation: (real: string) => Promise<T>) {
    try {
      return await operation(await guard(file));
    } catch {
      throw denied();
    }
  }

  const read = createReadToolDefinition(cwd, {
    operations: {
      access: (file) => permitted(file, (real) => fs.access(real, fs.constants.R_OK)),
      readFile: (file) => permitted(file, (real) => fs.readFile(real)),
      detectImageMimeType: (file) => permitted(file, detectSupportedImageMimeTypeFromFile),
    },
  });
  return defineTool({
    ...read,
    parameters: { ...read.parameters, properties: { ...read.parameters.properties,
      path: { ...read.parameters.properties.path, description: "The skill file to read: its skill://<name>/<file> location from <available_skills>" } } },
    constrainedSampling: false,
    async execute(id, args, signal, onUpdate, ctx) {
      const file = isSkillUri(args.path) ? resolveSkillUri(args.path, skillDirs) : null;
      if (file === null) throw denied();
      const target = file;
      const real = await permitted(target, async (canonical) => canonical);
      return read.execute(id, { ...args, path: real }, signal, onUpdate, ctx);
    },
  });
}
