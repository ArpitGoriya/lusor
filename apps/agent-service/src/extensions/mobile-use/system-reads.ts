import { APP_NAMES } from "@lusor/format";
import { NOTIFICATION_LIST_MAX, NOTIFICATION_TEXT_MAX, type NotificationEntry, type NotificationList } from "@lusor/local/shortcuts";

type SystemReadFormat = "markdown" | "json";
export type SystemRead =
  | { kind: "clipboard"; formats: SystemReadFormat[] }
  | { kind: "notifications"; app?: string; formats: SystemReadFormat[] };

const SYSTEM_READ_OPTIONS = ["app", "freshLaunch", "maxScreens", "maxVideos", "maxSecondsPerVideo", "captureCaptions"];

function addressPart(part: string): string {
  try {
    return decodeURIComponent(part).trim();
  } catch {
    return part.trim();
  }
}

export function systemReadOf(spec: unknown): SystemRead | { error: string } | null {
  const fields = spec && typeof spec === "object" && !Array.isArray(spec) ? (spec as Record<string, unknown>) : {};
  const url = typeof fields.url === "string" ? fields.url : "";
  const m = /^app:\/\/([^/?#\s]+)(\/[^?#\s]*)?$/iu.exec(url.trim());
  const kind = m ? addressPart(m[1] ?? "").toLowerCase() : "";
  if (kind !== "clipboard" && kind !== "notifications") return null;
  const refuse = (error: string) => ({ error: `${error}. Nothing was sent` });
  const parts = (m?.[2] ?? "").split("/").filter((part) => part.length > 0).map(addressPart);
  if (kind === "clipboard" && parts.length > 0) return refuse(`invalid_address: app://clipboard reads the phone's clipboard and takes no path, not "${url}"`);
  if (parts.length > 1) return refuse(`invalid_address: app://notifications keeps at most one app's notifications (app://notifications/<app>), not "${url}"`);
  const option = SYSTEM_READ_OPTIONS.find((key) => fields[key] !== undefined);
  if (option) return refuse(`unsupported_option: ${url} reads the phone itself, opens no app and reads no screen, so it takes no ${option}`);
  const formats: SystemReadFormat[] = [];
  for (const format of Array.isArray(fields.formats) ? fields.formats : ["markdown"]) {
    const typed = format && typeof format === "object" && !Array.isArray(format) ? (format as Record<string, unknown>) : null;
    const name = format === "markdown" ? "markdown"
      : format === "json" || (typed?.type === "json" && Object.keys(typed).length === 1) ? "json" : null;
    if (!name) {
      return refuse(`unsupported_format: ${url} answers markdown and a plain json format only, with no schema or prompt; ` +
        `${JSON.stringify(format)?.slice(0, 80)} is not one of them`);
    }
    if (!formats.includes(name)) formats.push(name);
  }
  if (formats.length === 0) return refuse(`unsupported_format: ${url} needs markdown, json or both`);
  return kind === "clipboard" ? { kind, formats } : { kind, formats, ...(parts[0] ? { app: parts[0] } : {}) };
}

function lusorAppName(pkg: string): string {
  const names = Object.entries(APP_NAMES).filter(([, ids]) => ids.android === pkg).map(([name]) => name);
  return names.find((name) => pkg.split(".").includes(name)) ?? names[0] ?? pkg;
}

const textOf = (v: unknown): string => (typeof v === "string" ? v : "");

export function systemNotifications(raw: unknown, filter: { package?: string; replyableOnly?: boolean }, project: (text: string) => string): NotificationList {
  const reply = raw && typeof raw === "object" ? (raw as { notifications?: unknown; truncated?: unknown }) : {};
  let truncated = reply.truncated === true;
  const cut = (text: string): string => {
    if (text.length <= NOTIFICATION_TEXT_MAX) return text;
    truncated = true;
    return text.slice(0, NOTIFICATION_TEXT_MAX);
  };
  const all = (Array.isArray(reply.notifications) ? reply.notifications : []).flatMap((row): NotificationEntry[] => {
    const r = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
    const pkg = textOf(r.package), key = textOf(r.key);
    if (!pkg || !key) return [];
    const postedAt = [r.postedAt, r.posted_at].find((t): t is number => typeof t === "number" && Number.isSafeInteger(t) && t > 0);
    const actions = (Array.isArray(r.actions) ? r.actions : [])
      .map((a) => (typeof a === "string" ? a : textOf((a as { label?: unknown } | null)?.label)))
      .filter((label) => label !== "")
      .map(project);
    return [{ key, app: lusorAppName(pkg), package: pkg, title: cut(project(textOf(r.title))), text: cut(project(textOf(r.text))),
      ...(postedAt !== undefined ? { postedAt } : {}), ...(r.replyable === true ? { replyable: true } : {}), ...(actions.length ? { actions } : {}) }];
  })
    .filter((e) => (filter.package === undefined || e.package === filter.package) && (!filter.replyableOnly || e.replyable === true))
    .sort((a, b) => (b.postedAt ?? -1) - (a.postedAt ?? -1));
  if (all.length > NOTIFICATION_LIST_MAX) truncated = true;
  return { notifications: all.slice(0, NOTIFICATION_LIST_MAX), truncated };
}

export function notificationsMarkdown(list: readonly NotificationEntry[]): string {
  const line = (text: string) => text.replace(/\s*\n\s*/g, " ").trim();
  return list.map((n) => `- **${line(n.title)}** (${n.app}): ${line(n.text)}`).join("\n");
}
