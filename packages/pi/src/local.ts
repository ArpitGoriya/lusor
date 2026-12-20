import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { isRecord } from "./responses.ts";

export type Mode = "local" | "cloud";

export interface LocalTarget {
  mode?: Mode;
  wda_url?: string;
  device?: string;
  id?: string;
}

const SIBLING_CLI = fileURLToPath(new URL("../../cli/dist/cli.js", import.meta.url));
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const NOT_INSTALLED =
  "Local mode runs the lusor CLI on this computer, and it was not found. Install it with `npm install -g lusor-ai`, " +
  "or set LUSOR_CLI_BIN to the path of the lusor command or of its dist/cli.js.";
const MISSING_ADB_REFUSAL = /^device_route_unavailable:\s+adb devices(?:\s+-l)? could not run:\s+spawn adb(?:\.exe)? ENOENT\b/i;
const MISSING_ADB_GUIDANCE =
  "device_route_unavailable: Android adb was not found on PATH. " +
  "Install Android SDK Platform-Tools or add adb to PATH, then verify with `adb devices -l`. " +
  "For an iPhone or iOS Simulator, start the Lusor WebDriverAgent runner and pass wda_url or set LUSOR_WDA_URL.";

export function formatLocalRefusal(refusal: string): string {
  return MISSING_ADB_REFUSAL.test(refusal.trim()) ? MISSING_ADB_GUIDANCE : refusal;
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

function command(): { file: string; args: string[] } {
  const named = process.env.LUSOR_CLI_BIN?.trim();
  const path = named || (existsSync(SIBLING_CLI) ? SIBLING_CLI : "lusor");
  if (!/\.[cm]?js$/.test(path)) return { file: path, args: [] };
  if (!existsSync(path)) throw new Error(NOT_INSTALLED);
  const runtime = /^(node|bun)(\.exe)?$/i.test(basename(process.execPath)) ? process.execPath : "node";
  return { file: runtime, args: [path] };
}

function parsed(stdout: string): unknown {
  try {
    return JSON.parse(stdout);
  } catch {
    return undefined;
  }
}

export function runLusor(args: string[], signal: AbortSignal | undefined): Promise<{ body: unknown; failed: boolean }> {
  const { file, args: prefix } = command();
  return new Promise((resolve, reject) => {
    execFile(file, [...prefix, ...args], { signal, maxBuffer: MAX_OUTPUT_BYTES }, (error, stdout, stderr) => {
      if (signal?.aborted) return reject(new Error("The local run was stopped."));
      const code: unknown = error?.code;
      if (code === "ENOENT") return reject(new Error(NOT_INSTALLED));
      const body = parsed(stdout);
      const exitCode = typeof code === "number" ? code : error ? 1 : 0;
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
