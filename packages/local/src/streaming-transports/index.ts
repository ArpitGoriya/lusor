import type { Transport, TransportConfig } from "./types.js";
import { createStdoutTransport } from "./stdout.js";
import { createFileTransport } from "./file.js";
import { createWebhookTransport } from "./webhook.js";
import { createSseTransport } from "./sse.js";

export type { Transport, TransportConfig, TransportEvent } from "./types.js";

type LooseTransportConfig = { type: string; [key: string]: unknown };

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every((v) => typeof v === "string");
}

function isEventFilter(value: unknown): value is { events?: string[] } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const events = "events" in value ? value.events : undefined;
  return events === undefined || (Array.isArray(events) && events.every((e) => typeof e === "string"));
}

/** Creates a transport from a validated config. Unknown or malformed transport configs throw. */
export function createTransport(config: TransportConfig | LooseTransportConfig): Transport {
  switch (config.type) {
    case "stdout":
      return createStdoutTransport({ type: "stdout" });
    case "file": {
      const path = "path" in config ? config.path : undefined;
      const format = "format" in config ? config.format : undefined;
      if (!nonEmptyString(path)) {
        throw new Error('Invalid "file" transport config: "path" must be a non-empty string.');
      }
      if (format !== undefined && format !== "ndjson") {
        throw new Error('Invalid "file" transport config: "format" must be "ndjson".');
      }
      return createFileTransport({ type: "file", path, ...(format ? { format } : {}) });
    }
    case "webhook": {
      const url = "url" in config ? config.url : undefined;
      const headers = "headers" in config ? config.headers : undefined;
      const filter = "filter" in config ? config.filter : undefined;
      if (!nonEmptyString(url)) {
        throw new Error('Invalid "webhook" transport config: "url" must be a non-empty string.');
      }
      if (headers !== undefined && !isStringRecord(headers)) {
        throw new Error('Invalid "webhook" transport config: "headers" must be a map of string values.');
      }
      if (filter !== undefined && !isEventFilter(filter)) {
        throw new Error('Invalid "webhook" transport config: "filter.events" must be an array of strings.');
      }
      return createWebhookTransport({
        type: "webhook",
        url,
        ...(headers !== undefined ? { headers } : {}),
        ...(filter !== undefined ? { filter } : {}),
      });
    }
    case "sse": {
      const bind = "bind" in config ? config.bind : undefined;
      const corsOrigin = "cors_origin" in config ? config.cors_origin : undefined;
      if (!nonEmptyString(bind)) {
        throw new Error('Invalid "sse" transport config: "bind" must be a non-empty string.');
      }
      if (corsOrigin !== undefined && typeof corsOrigin !== "string") {
        throw new Error('Invalid "sse" transport config: "cors_origin" must be a string.');
      }
      return createSseTransport({
        type: "sse",
        bind,
        ...(corsOrigin !== undefined ? { cors_origin: corsOrigin } : {}),
      });
    }
    default:
      throw new Error(`Unknown transport type: "${config.type}". Check your streaming config.`);
  }
}
