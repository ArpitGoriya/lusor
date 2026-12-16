export interface TransportEvent {
  /** Event type, e.g. "tool.started", "session.completed" */
  event: string;
  payload: unknown;
  /** Unix epoch milliseconds */
  ts: number;
  sessionId?: string;
}

export interface Transport {
  /** Human-readable transport name for logging */
  name: string;
  emit(event: TransportEvent): Promise<void>;
  /** Optional cleanup (close file handles, HTTP connections, SSE server). */
  close?(): Promise<void>;
}

export interface StdoutTransportConfig {
  type: "stdout";
}

export interface FileTransportConfig {
  type: "file";
  /** File path. Supports ${session_id} template substitution. */
  path: string;
  /** Output format. Default: "ndjson" */
  format?: "ndjson";
}

export interface WebhookTransportConfig {
  type: "webhook";
  /** Target URL for HTTP POST */
  url: string;
  /** Optional HTTP headers (e.g. Authorization). Values support ${VAR} env interpolation. */
  headers?: Record<string, string>;
  /** Optional per-transport event filter */
  filter?: { events?: string[] };
}

export interface SseTransportConfig {
  type: "sse";
  bind: string;
  cors_origin?: string;
}

export type TransportConfig =
  | StdoutTransportConfig
  | FileTransportConfig
  | WebhookTransportConfig
  | SseTransportConfig;
