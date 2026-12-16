import type { Static, TSchema } from "typebox";
import type { JevAnswer, JevImage, JevQuestion } from "@lusor/local/checker";

export { Type } from "typebox";
export type { Static, TSchema } from "typebox";

export interface WorkspaceToolsConfig {
  readonly api_base_url: string;
  readonly internal_api_token: string;
  readonly control_url: string;
  readonly workspace_id: string;
  readonly session_id: string;
  readonly platform: "android" | "ios";
  readonly task: string;
  readonly sms_session_started_at_ms: number;
}

export interface WorkspaceToolResult {
  content: Array<{ type: "text"; text: string }>;
  details: unknown;
  isError?: boolean;
}

export interface WorkspaceTool<P extends TSchema = TSchema> {
  name: string;
  label: string;
  description: string;
  promptSnippet?: string;
  executionMode?: "sequential";
  parameters: P;
  execute(toolCallId: string, params: Static<P>, signal?: AbortSignal): Promise<WorkspaceToolResult>;
}

/** The agent's current default phone, read when its turn was created. `online` is null when it could not be read. */
export interface DefaultPhone {
  readonly deviceId: string;
  readonly label?: string | null;
  readonly name?: string | null;
  readonly online?: boolean | null;
  readonly attention?: { readonly code: string; readonly message: string } | null;
}

/** A capture and its size in tap units, the units `tap` takes. */
export interface WorkspacePhoneCapture {
  readonly image: JevImage;
  readonly width: number;
  readonly height: number;
}

/**
 * The session's own phone, through the same guards, read mode and billing as the model's device tools. `capture` is null when
 * no picture may be read now; `tap` resolves to null when the tap was sent, else to the refusal or error text; `ask` sends
 * screen-checker questions through the session's egress filter and bills them as the session's other screen checks, and `spent` hears
 * each request's cost in USD.
 */
export interface WorkspacePhone {
  capture(signal: AbortSignal): Promise<WorkspacePhoneCapture | null>;
  tap(x: number, y: number, signal: AbortSignal): Promise<string | null>;
  ask(purpose: string, images: Record<string, JevImage>, questions: Record<string, JevQuestion>,
    opts: { signal: AbortSignal; spent?: (usd: number) => void }): Promise<Record<string, JevAnswer>>;
}

/** What one session's mobile-use extension lends a workspace plugin. */
export interface WorkspaceToolsHost {
  readonly config: WorkspaceToolsConfig;
  /** Null on a deviceless run, a tree-only read mode or without the screen checker. */
  readonly phone: WorkspacePhone | null;
  /** Text-only screen-checker query through the session's egress filter and billing; available on deviceless and tree-mode runs when the screen checker is configured. */
  readonly askText?: (
    purpose: string,
    state: string | Record<string, unknown>,
    questions: Record<string, JevQuestion>,
    opts?: { signal?: AbortSignal; spent?: (usd: number) => void },
  ) => Promise<Record<string, JevAnswer>>;
  readonly progressFieldSchema: TSchema;
  registerTool<P extends TSchema>(tool: WorkspaceTool<P>): void;
  processProgressField(progress: unknown): Promise<void>;
  onBeforeAgentStart(reset: () => void): void;
  onToolBatch?: (listener: (calls: ReadonlyArray<{ id: string; name: string; arguments: Record<string, unknown> }>) => void) => void;
  onTurnEnd?: (listener: () => void) => void;
  withoutBindingNote(task: string): string;
  deviceActionInFlight(): boolean;
  noteTaskDelegated(): void;
}

/** Tools a hosted deployment adds to every session. Tool lists are in roster order. */
export interface WorkspaceToolsPlugin {
  readonly snippets: Readonly<Record<string, string>>;
  readonly deviceTurnTools: readonly string[];
  readonly routedTurnTools: readonly string[];
  readonly devicelessTurnTools: readonly string[];
  readonly orchestratorTools: readonly string[];
  orchestratorInstruction(defaultPhone: DefaultPhone | null): string;
  readonly noPhonesNote: string;
  register(host: WorkspaceToolsHost): void;
}

let plugin: WorkspaceToolsPlugin | undefined;
let registrationClosed = false;

/** Register once, before any session starts. A registered plugin cannot be replaced. */
export function registerWorkspaceToolsPlugin(candidate: WorkspaceToolsPlugin): void {
  if (registrationClosed || plugin || typeof candidate?.register !== "function") {
    throw new Error("Workspace tools registration is closed or invalid");
  }
  plugin = candidate;
}

export function getWorkspaceToolsPlugin(): WorkspaceToolsPlugin | undefined {
  registrationClosed = true;
  return plugin;
}
