import { open } from "node:fs/promises";
import { isAbsolute } from "node:path";
import type { ImageContent, JsonValue, TextContent } from "@earendil-works/pi-ai";
import type { AgentToolResult, Theme, ToolDefinition, ToolRenderResultOptions } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { LusorError } from "@lusor/sdk";
import { isRecord } from "./responses.ts";

interface Details {
  summary: string;
}

export type ToolResult = AgentToolResult<Details>;

type RenderContext = Parameters<NonNullable<ToolDefinition["renderResult"]>>[3];

export const LIMITS = {
  markdown: 20_000,
  output: 8_000,
  json: 8_000,
  crawlPage: 4_000,
  crawlTotal: 24_000,
  listLines: 200,
} as const;

export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n… [${text.length - max} more characters not shown]`;
}

export function json(value: unknown, max: number = LIMITS.json): string {
  return clip(typeof value === "string" ? value : JSON.stringify(value, null, 2), max);
}

export function credits(value: number | undefined): string | undefined {
  return value === undefined ? undefined : `credits used: ${value}`;
}

const DATA_URL = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/is;
const RAW_PICTURE = /^(iVBORw0KGgo|\/9j\/)[A-Za-z0-9+/=]{100,}$/;
const MAX_IMAGES = 3;
const MAX_PICTURE_BYTES = 5 * 1024 * 1024;

function sniff(bytes: Buffer): string | undefined {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return undefined;
}

function decodedBytes(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function inlinePicture(mimeType: string, data: string): ImageContent | undefined {
  return decodedBytes(data) > MAX_PICTURE_BYTES ? undefined : { type: "image", mimeType, data };
}

async function readCapped(response: Response): Promise<Buffer | undefined> {
  const declared = Number(response.headers.get("content-length"));
  if (!response.body || declared > MAX_PICTURE_BYTES) {
    await response.body?.cancel();
    return undefined;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks, total);
    total += value.byteLength;
    if (total > MAX_PICTURE_BYTES) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
}

const PRIVATE_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa", ".lan"];

function publicHttpsUrl(value: string): URL | undefined {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return undefined;
  const host = url.hostname.toLowerCase().replace(/\.+$/, "");
  const literalIp = /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.startsWith("[");
  if (literalIp || !host.includes(".") || PRIVATE_SUFFIXES.some((suffix) => host.endsWith(suffix))) return undefined;
  return url;
}

async function savedPicture(path: string): Promise<ImageContent | undefined> {
  try {
    const file = await open(path, "r");
    try {
      if ((await file.stat()).size > MAX_PICTURE_BYTES) return undefined;
      const bytes = await file.readFile();
      const mimeType = sniff(bytes);
      return mimeType ? { type: "image", mimeType, data: bytes.toString("base64") } : undefined;
    } finally {
      await file.close();
    }
  } catch {
    return undefined;
  }
}

async function loadPicture(value: string, signal: AbortSignal | undefined, local: boolean): Promise<ImageContent | undefined> {
  const inline = DATA_URL.exec(value);
  if (inline?.[1] && inline[2]) return inlinePicture(inline[1], inline[2]);
  if (RAW_PICTURE.test(value)) return inlinePicture(value.startsWith("/9j/") ? "image/jpeg" : "image/png", value);
  if (local && isAbsolute(value)) return savedPicture(value);
  const url = publicHttpsUrl(value);
  if (!url) return undefined;
  try {
    const timeout = AbortSignal.timeout(15_000);
    const response = await fetch(url, { redirect: "manual", signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    if (!response.ok) {
      await response.body?.cancel();
      return undefined;
    }
    const bytes = await readCapped(response);
    const mimeType = bytes && sniff(bytes);
    if (!bytes || !mimeType) return undefined;
    return { type: "image", mimeType, data: bytes.toString("base64") };
  } catch {
    return undefined;
  }
}

export function isPicture(value: string): boolean {
  return DATA_URL.test(value) || RAW_PICTURE.test(value);
}

export async function attach(value: string | undefined, images: ImageContent[], signal: AbortSignal | undefined, local = false): Promise<boolean> {
  if (!value || images.length >= MAX_IMAGES) return false;
  const image = await loadPicture(value, signal, local);
  if (image) images.push(image);
  return image !== undefined;
}

export function links(values: string[] | undefined): string[] | undefined {
  const kept = values?.filter((value) => !isPicture(value));
  return kept?.length ? kept : undefined;
}

interface Screenshot {
  line?: string;
  screenshot?: string;
  screenshotAttached?: boolean;
}

export async function showScreenshot(
  value: string | undefined,
  images: ImageContent[],
  signal: AbortSignal | undefined,
  local = false,
): Promise<Screenshot> {
  if (!value) return {};
  const attached = await attach(value, images, signal, local);
  const link = isPicture(value) ? undefined : value;
  const source = link ? ` (${local ? "file" : "link"}: ${link})` : "";
  const line = attached ? `screenshot: attached below${source}` : link ? `screenshot: ${link}` : "screenshot: not attached";
  return { line, screenshot: link, screenshotAttached: attached };
}

type Line = string | false | 0 | null | undefined;

export function result(summary: string, body: Line[], data: object, images: ImageContent[] = []): ToolResult {
  const text = [summary, ...body].filter((line): line is string => typeof line === "string" && line.length > 0).join("\n");
  const content: (TextContent | ImageContent)[] = [{ type: "text", text }, ...images];
  const structuredContent: JsonValue = JSON.parse(JSON.stringify(data));
  return { content, details: { summary }, structuredContent };
}

const CATALOG_ONLY = "Catalog installs work on Lusor Phones only. On the user's own phone, ask lusor_agent to install the app from the app store.";

const HINTS: Record<string, string> = {
  credits_exhausted: "The workspace is out of credits. Add credits or upgrade the plan in the Lusor app; do not retry.",
  billing_required: "This phone is not covered by a paid plan. Check the plan in the Lusor app; do not retry.",
  device_busy: "The phone is busy with another task. Wait for it or stop it, then try again.",
  task_running: "The task is still running a turn. Read it by its id and wait for it to finish.",
  device_required: "The workspace has several phones: pass `device` with a phone id from lusor_devices.",
  unknown_device: "No phone in this workspace has that id: list them with lusor_devices.",
  no_device: "The workspace has no phone to run this on. Pair one in the Lusor app first.",
  dispatch_outcome_unknown:
    "The request may already be running on the phone. Do not send it again: check the task by its id.",
  task_dispatch_unknown: "The task's start could not be confirmed. Do not send it again: check the task by its id.",
  install_outcome_unknown: 'The install may have started. Check it with lusor_account action "installs" before trying again.',
  unsupported_tier: CATALOG_ONLY,
  unsupported_platform: CATALOG_ONLY,
  tier_phone_limit: "The plan has no free phone slot for that many phones. The plan changes in the Lusor app.",
  last_phone: "This is the plan's last Lusor Phone. It cannot be removed here; the plan is cancelled in the Lusor app.",
  reset_in_progress: "The phone is already being wiped. Do not wipe it again.",
};

const STATUS_HINTS: Record<number, string> = {
  401: "The API key was refused. Check LUSOR_API_KEY.",
  402: "The workspace cannot pay for this run. Check credits and plan in the Lusor app; do not retry.",
  403: "This API key may not do that.",
};

function describeError(error: unknown): string {
  if (error instanceof LusorError && error.statusCode !== undefined) {
    const body = error.body;
    const fields = isRecord(body) ? body : {};
    const code = typeof fields.error === "string" ? fields.error : undefined;
    const message = typeof fields.message === "string" ? fields.message : typeof body === "string" ? body : undefined;
    const devices = Array.isArray(fields.devices) ? fields.devices.filter((d) => typeof d === "string") : [];
    return [
      `Lusor API ${error.statusCode}${code ? ` ${code}` : ""}${message ? `: ${clip(message.trim(), 600)}` : ""}`,
      devices.length ? `phones: ${devices.slice(0, 20).join(", ")}` : undefined,
      (code && HINTS[code]) ?? STATUS_HINTS[error.statusCode],
    ]
      .filter(Boolean)
      .join("\n");
  }
  return error instanceof Error ? error.message : String(error);
}

export function failure(error: unknown, sent?: { id: string; tool: string }): Error {
  const text = describeError(error);
  if (!sent) return new Error(text);
  return new Error(`${text}\nThis call already reached task ${sent.id}. Do not send it again: check it with ${sent.tool} and id "${sent.id}".`);
}

export function renderCallLine(name: string, subject: string | undefined, theme: Theme): Text {
  const head = theme.fg("toolTitle", theme.bold(name));
  return new Text(subject ? `${head} ${theme.fg("accent", subject)}` : head, 0, 0);
}

export function renderResultView(
  value: ToolResult,
  options: ToolRenderResultOptions,
  theme: Theme,
  context: RenderContext,
): Text {
  const text = value.content.find((part): part is TextContent => part.type === "text")?.text ?? "";
  if (context.isError) return new Text(theme.fg("error", options.expanded ? text : (text.split("\n")[0] ?? "")), 0, 0);
  if (options.isPartial) return new Text(theme.fg("muted", text), 0, 0);
  if (options.expanded) return new Text(text, 0, 0);
  const summary = value.details?.summary ?? text.split("\n")[0] ?? "";
  const more = text.length > summary.length ? ` ${theme.fg("dim", context.keyHint("app.tools.expand", "to expand"))}` : "";
  return new Text(`${summary}${more}`, 0, 0);
}
