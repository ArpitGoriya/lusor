import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const STAR_NUDGE_MESSAGE =
  "\nLiked Lusor Local? Star us on GitHub: https://github.com/lusor-ai/lusor (or run: gh repo star lusor-ai/lusor)\n";

export interface StarNudgeOptions {
  stderrIsTTY?: boolean;
  argv?: readonly string[];
  env?: Readonly<Record<string, string | undefined>>;
  homeDir?: string;
  writeStderr?: (chunk: string) => void;
}

function isEnabledFlag(value: string | undefined): boolean {
  if (value === undefined) return false;
  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 && normalized !== "0" && normalized !== "false";
}

function hasJsonFlag(argv: readonly string[]): boolean {
  for (const arg of argv) {
    if (arg === "--") return false;
    if (arg === "--json") return true;
    if (arg.startsWith("--json=") && isEnabledFlag(arg.slice("--json=".length))) return true;
  }
  return false;
}

export function resolveStarNudgeMarkerPath(
  env: Readonly<Record<string, string | undefined>>,
  homeDir: string,
): string | undefined {
  const lusorStateDir = env.LUSOR_STATE_DIR?.trim();
  if (lusorStateDir) return join(lusorStateDir, "star-nudge-shown");
  const xdgStateHome = env.XDG_STATE_HOME?.trim();
  if (xdgStateHome) return join(xdgStateHome, "lusor", "star-nudge-shown");
  const trimmedHome = homeDir.trim();
  if (!trimmedHome) return undefined;
  return join(trimmedHome, ".lusor", "star-nudge-shown");
}

export function maybePrintStarNudge(options: StarNudgeOptions = {}): boolean {
  const stderrIsTTY = options.stderrIsTTY ?? Boolean(process.stderr.isTTY);
  if (!stderrIsTTY) return false;

  const env = options.env ?? process.env;
  if (isEnabledFlag(env.CI) || isEnabledFlag(env.LUSOR_NO_STAR_NUDGE) || isEnabledFlag(env.DO_NOT_TRACK)) {
    return false;
  }

  const argv = options.argv ?? process.argv.slice(2);
  if (hasJsonFlag(argv)) return false;

  try {
    const homeDir = options.homeDir ?? homedir();
    const markerPath = resolveStarNudgeMarkerPath(env, homeDir);
    if (!markerPath) return false;

    mkdirSync(dirname(markerPath), { recursive: true });
    writeFileSync(markerPath, "", { flag: "wx", mode: 0o600 });

    const writeStderr = options.writeStderr ?? ((chunk: string) => {
      process.stderr.write(chunk);
    });
    writeStderr(STAR_NUDGE_MESSAGE);
    return true;
  } catch {
    return false;
  }
}
