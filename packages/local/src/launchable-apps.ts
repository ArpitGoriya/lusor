import type { DeviceDriver } from "./device-driver.js";

export const LAUNCHABLE_APPS_COMMAND =
  "cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER";

const TIMEOUT_MS = 20_000;
const MAX_OUTPUT_LINES = 20_000;
export const MAX_APPS = 300;

const COMPONENT = /^\s*([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+)\/(\.?[A-Za-z0-9_$]+(?:\.[A-Za-z0-9_$]+)*)\s*$/;

interface LaunchableApp { package: string; activity: string }

type LaunchableAppsResult =
  | { ok: true; apps: LaunchableApp[]; truncated: boolean }
  | { ok: false; reason: string };

export function parseLaunchableApps(output: string): { apps: LaunchableApp[]; truncated: boolean } {
  const byPackage = new Map<string, string>();
  const lines = output.split("\n", MAX_OUTPUT_LINES + 1);
  let truncated = lines.length > MAX_OUTPUT_LINES;
  for (const [i, line] of lines.entries()) {
    if (i === MAX_OUTPUT_LINES) break;
    const match = COMPONENT.exec(line);
    if (!match) continue;
    const [, pkg, activity] = match;
    if (byPackage.has(pkg)) continue;
    if (byPackage.size >= MAX_APPS) { truncated = true; break; }
    byPackage.set(pkg, activity.startsWith(".") ? pkg + activity : activity);
  }
  const apps = [...byPackage].map(([pkg, activity]) => ({ package: pkg, activity })).sort((a, b) => a.package.localeCompare(b.package));
  return { apps, truncated };
}

export function launchableAppsText(result: LaunchableAppsResult): string {
  if (!result.ok) {
    return `list_apps: can't list the apps on this phone (${result.reason}). Find the app on the screen instead (home screen, its folders, or the launcher's app list).`;
  }
  return [
    `${result.apps.length} launchable apps on this phone (package id, then its launcher activity)${result.truncated ? `; list cut at ${MAX_APPS}` : ""}:`,
    ...result.apps.map((a) => `${a.package}  ${a.activity}`),
    "Open one with open_app({app: <package id>}) using the exact package id from this list, never a guessed one. Names are not listed: tell the app by its package id; if unsure, launch it and read its screen.",
  ].join("\n");
}

interface LaunchableAppsInput {
  driver: Pick<DeviceDriver, "channelShell">;
  userId: number | null;
  signal?: AbortSignal;
}

export async function readLaunchableApps(input: LaunchableAppsInput): Promise<LaunchableAppsResult> {
  const user = input.userId !== null && Number.isInteger(input.userId) && input.userId >= 0 ? ` --user ${input.userId}` : "";
  const command = LAUNCHABLE_APPS_COMMAND.replace("query-activities", `query-activities${user}`);

  return await new Promise<LaunchableAppsResult>((resolve) => {
    let settled = false;
    const request = new AbortController();
    const finish = (r: LaunchableAppsResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      request.abort();
      input.signal?.removeEventListener("abort", onAbort);
      resolve(r);
    };
    const onAbort = () => finish({ ok: false, reason: "cancelled" });
    const timer = setTimeout(() => finish({ ok: false, reason: "the phone did not answer in time" }), TIMEOUT_MS);
    if (input.signal?.aborted) return onAbort();
    input.signal?.addEventListener("abort", onAbort, { once: true });

    input.driver.channelShell(command, request.signal).then((outcome) => {
      if (!outcome.answered) {
        return finish({ ok: false, reason: "closed" in outcome ? "the device connection closed" : `the phone refused the read (HTTP ${outcome.status})` });
      }
      if (outcome.reply.success !== true) return finish({ ok: false, reason: "this phone has no shell for the read" });
      const { apps, truncated } = parseLaunchableApps(typeof outcome.reply.output === "string" ? outcome.reply.output : "");
      if (apps.length === 0) return finish({ ok: false, reason: "the read returned no apps" });
      finish({ ok: true, apps, truncated });
    }, () => finish({ ok: false, reason: input.signal?.aborted ? "cancelled" : "no device connection" }));
  });
}
