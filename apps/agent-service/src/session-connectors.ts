import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import type { RunConfig } from "./types.js";

/** A session's connector tools: a session extension, the names of the tools it adds, and `close`, awaited before the session is disposed. */
export interface SessionConnectors {
  factory: ExtensionFactory;
  toolNames: string[];
  close(): Promise<void>;
}

export interface ConnectorsLoadOptions {
  apiBaseUrl: string;
  logPath: string;
  signal?: AbortSignal;
}

/** Loads a session's connectors, or undefined when it has none. */
export type ConnectorsLoader = (req: RunConfig, opts: ConnectorsLoadOptions) => Promise<SessionConnectors | undefined>;

let loader: ConnectorsLoader = async () => undefined;

export function registerConnectorsLoader(next: ConnectorsLoader): void {
  loader = next;
}

export function loadSessionConnectors(req: RunConfig, opts: ConnectorsLoadOptions): Promise<SessionConnectors | undefined> {
  return loader(req, opts);
}
