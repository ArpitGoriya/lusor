import { execFile } from "node:child_process";
import { accessSync, constants, existsSync, statSync } from "node:fs";
import { basename, delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isRecord } from "./responses.ts";

export type Mode = "local" | "cloud";

export interface LocalTarget {
  mode?: Mode;
  wda_url?: string;
  device?: string;
  id?: string;
}

export interface CliCommand {
  file: string;
  args: string[];
  explicit: boolean;
}

const SIBLING_CLI = fileURLToPath(new URL("../../cli/dist/cli.js", import.meta.url));
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const DEFAULT_CLI_MISSING =
  "Local mode runs the lusor CLI on this computer, and the default `lusor` command was not found on PATH. " +
  "Install it with `npm install -g lusor-ai` or add `lusor` to PATH, or set LUSOR_CLI_BIN to the path of the lusor executable or its dist/cli.js.";
const EXPLICIT_CLI_MISSING =
  "The configured LUSOR_CLI_BIN path was not found or is not a file. " +
  "Check that LUSOR_CLI_BIN points to an existing lusor executable or dist/cli.js file, or unset LUSOR_CLI_BIN to use lusor from PATH.";
const EXPLICIT_CLI_PERMISSION_DENIED =
  "The configured LUSOR_CLI_BIN path could not be run (permission denied). " +
  "Check read permissions for a JS entry file or execute permissions for a binary (for example with `chmod +x`), or unset LUSOR_CLI_BIN to use lusor from PATH.";
const DEFAULT_CLI_PERMISSION_DENIED =
  "The lusor CLI on PATH could not be run (permission denied). " +
  "Check read permissions for a JS entry file or execute permissions for a binary (for example with `chmod +x`), or set LUSOR_CLI_BIN to a runnable lusor executable or dist/cli.js.";
const MISSING_ADB_REFUSAL = /^device_route_unavailable:\s+adb devices(?:\s+-l)? could not run:\s+spawn adb(?:\.exe)? ENOENT\b/i;
const MISSING_ADB_GUIDANCE =
  "device_route_unavailable: Android adb was not found on PATH. " +
  "Install Android SDK Platform-Tools or add adb to PATH, then verify with `adb devices -l`. " +
  "For an iPhone or iOS Simulator, start the Lusor WebDriverAgent runner and pass wda_url or set LUSOR_WDA_URL.";

export function formatLocalRefusal(refusal: string): string {
  return MISSING_ADB_REFUSAL.test(refusal.trim()) ? MISSING_ADB_GUIDANCE : refusal;
}

export function formatCliLaunchError(code: unknown, explicitCliBin: boolean): string | undefined {
  if (code === "ENOENT" || code === "ENOTDIR") {
    return explicitCliBin ? EXPLICIT_CLI_MISSING : DEFAULT_CLI_MISSING;
  }
  if (code === "EACCES" || code === "EPERM") {
    return explicitCliBin ? EXPLICIT_CLI_PERMISSION_DENIED : DEFAULT_CLI_PERMISSION_DENIED;
  }
  return undefined;
}

function errorCode(error: unknown): unknown {
  return isRecord(error) ? error.code : undefined;
}

function hasNonExecutableOnPath(binary: string, pathEnv: string | undefined): boolean {
  if (!pathEnv || binary.includes("/") || binary.includes("\\")) return false;
  for (const dir of pathEnv.split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir, binary);
    try {
      if (!statSync(candidate).isFile()) continue;
      accessSync(candidate, constants.X_OK);
    } catch (error) {
      const code = errorCode(error);
      if (code === "EACCES" || code === "EPERM") return true;
    }
  }
  return false;
}

export function isLocal(target: LocalTarget): boolean {
  const localOnly = target.wda_url !== undefined || target.id?.startsWith("local-") === true || /^https?:\/\//i.test(target.device ?? "");
  if (target.mode === "cloud" && localOnly) {
    throw new Error("wda_url, a local- id and a device address belong to a phone on this computer: use mode \"local\".");
  }
  if (target.mode) return target.mode === "local";
  return localOnly || !process.env.LUSOR_API_KEY?.trim();
}

export function cloudOnly(tool: string, mode: Mode | undefined): void {
  if (mode === "local") {
    throw new Error(`${tool} runs on Lusor Cloud only. To drive a phone attached to this computer, use lusor_devices, lusor_interact, lusor_scrape, lusor_crawl or lusor_agent with mode "local".`);
  }
}

export function targetArgs(target: LocalTarget): string[] {
  return [...(target.device ? [`--device=${target.device}`] : []), ...(target.wda_url ? [`--wda-url=${target.wda_url}`] : [])];
}

export function resolveCliCommand(
  env: NodeJS.ProcessEnv = process.env,
  siblingCli: string = SIBLING_CLI,
): CliCommand {
  const named = env.LUSOR_CLI_BIN?.trim();
  const explicit = Boolean(named);
  const path = named || (existsSync(siblingCli) ? siblingCli : "lusor");
  if (!/\.[cm]?js$/i.test(path)) return { file: path, args: [], explicit };
  try {
    if (!statSync(path).isFile()) {
      throw new Error(explicit ? EXPLICIT_CLI_MISSING : DEFAULT_CLI_MISSING);
    }
    accessSync(path, constants.R_OK);
  } catch (error) {
    const launchError = formatCliLaunchError(errorCode(error), explicit);
    if (launchError) throw new Error(launchError);
    throw error;
  }
  const runtime = /^(node|bun)(\.exe)?$/i.test(basename(process.execPath)) ? process.execPath : "node";
  return { file: runtime, args: [path], explicit };
}

function parsed(stdout: string): unknown {
  try {
    return JSON.parse(stdout);
  } catch {
    return undefined;
  }
}

export function runLusor(args: string[], signal: AbortSignal | undefined): Promise<{ body: unknown; failed: boolean }> {
  let cli: CliCommand;
  try {
    cli = resolveCliCommand();
  } catch (error) {
    return Promise.reject(error);
  }
  return new Promise((resolve, reject) => {
    execFile(cli.file, [...cli.args, ...args], { signal, maxBuffer: MAX_OUTPUT_BYTES }, (error, stdout, stderr) => {
      if (signal?.aborted) return reject(new Error("The local run was stopped."));
      const rawCode: unknown = error?.code;
      const effectiveCode =
        rawCode === "ENOENT" && cli.args.length === 0 && hasNonExecutableOnPath(cli.file, process.env.PATH) ? "EACCES" : rawCode;
      const launchError = formatCliLaunchError(effectiveCode, cli.explicit);
      if (launchError) return reject(new Error(launchError));
      const body = parsed(stdout);
      const exitCode = typeof rawCode === "number" ? rawCode : error ? 1 : 0;
      if (body === undefined) {
        const tail = stderr.trim().split("\n").slice(-5).join("\n");
        return reject(new Error(`lusor ${args[0]} gave no result (exit ${exitCode})${tail ? `:\n${tail}` : ""}`));
      }
      const refusal = isRecord(body) ? body.error : undefined;
      if (exitCode === 2) {
        return reject(new Error(typeof refusal === "string" ? formatLocalRefusal(refusal) : `lusor ${args[0]} refused the request`));
      }
      resolve({ body, failed: exitCode !== 0 });
    });
  });
}
