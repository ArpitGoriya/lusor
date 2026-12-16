import type { AssistantMessage, Usage } from "@earendil-works/pi-ai";
import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import type { RunConfig } from "./types.js";

export interface ScreenshotCapture {
  source: "replay_frame" | "screenshot_tool";
  tool: string;
  toolCallId?: string;
  stepIndex?: number;
  load(): Promise<{ data: Uint8Array; mimeType: string } | null>;
}

export interface ScreenshotSink {
  gate(isOpen: () => boolean): void;
  capture(shot: ScreenshotCapture): Promise<void>;
  gateClosed(): void;
  redactWith?(redact: ((value: unknown) => unknown) | undefined): void;
}

export interface BilledGeneration {
  role: "main" | "verifier" | "clef";
  provider: string;
  model: string;
  usage: Usage | undefined;
  latencyMs?: number;
  isError: boolean;
  stopReason?: string;
  toolCalls?: Array<{ name: string; arguments: unknown; id?: string }>;
  toolRoster?: readonly string[];
}

export type BilledGenerationSink = (generation: BilledGeneration) => void;

export function messageGeneration(
  message: AssistantMessage,
  role: BilledGeneration["role"],
  toolRoster?: readonly string[],
): BilledGeneration {
  return { role, provider: message.provider, model: message.model, usage: message.usage,
    latencyMs: Math.max(0, Date.now() - message.timestamp), isError: message.stopReason === "error",
    stopReason: message.stopReason,
    toolCalls: (Array.isArray(message.content) ? message.content : [])
      .filter((block) => block?.type === "toolCall" && typeof block.name === "string" && block.name)
      .map((block) => ({ name: (block as { name: string }).name, arguments: (block as { arguments?: unknown }).arguments,
        id: (block as { id?: string }).id })),
    ...(toolRoster ? { toolRoster } : {}) };
}

/** One run's analytics: a session extension, the sink for each model call and each screenshot, and `end` once the run is over. */
export interface RunAnalytics {
  factory: ExtensionFactory;
  generation: BilledGenerationSink;
  screenshots: ScreenshotSink;
  end(failed?: boolean): void;
}

/** Builds a run's analytics, or undefined to send none. `model` is the run's resolved model. */
export type AnalyticsFactory = (req: RunConfig, model: string) => RunAnalytics | undefined;

let factory: AnalyticsFactory = () => undefined;

export function registerAnalytics(next: AnalyticsFactory): void {
  factory = next;
}

export function createRunAnalytics(req: RunConfig, model: string): RunAnalytics | undefined {
  return factory(req, model);
}
