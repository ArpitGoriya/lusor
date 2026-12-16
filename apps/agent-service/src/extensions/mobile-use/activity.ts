import type { Model } from "@earendil-works/pi-ai/compat";
import { db, dbConfigured } from "../../db.js";
import type { StructuredNode } from "@lusor/format";
import { elideListTrees } from "@lusor/local/list-tree";
import { elideWithHeldPictures, type Picture } from "../../screenshot-elision.js";
import { DEVICE_TOOL_NAMES } from "../device-tools.js";
import { artifactStore } from "../../artifact-store.js";
import { elideScreenReads, SCREEN_READ_BLOCK, SCREEN_READ_KEEP } from "../../screen-read-elision.js";
import { capEventData } from "./events.js";
import { EVENT_MODEL_NUMBERS } from "./journal.js";
import type { MobileSession } from "./session.js";

export function createActivity(mobile: MobileSession) {
  const {
    config, console, egressDeep, env, envFlagSession, pi, deviceMutationCalls,
  } = mobile;

  async function releasePendingRecordingReservation(): Promise<void> {
    if (!dbConfigured()) {
      throw new Error("cannot release pending recording reservation: database unavailable");
    }
    try {
      await db().releasePendingRecordingReservation(config.session_id);
    } catch (error) {
      throw new Error(`pending recording reservation release failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    console.info(
      `[mobile-use] released pending recording reservation for ${config.session_id}`,
    );
  }

  function uiStatePublicUrl(index: number): string {
    const path = `/v1/sessions/${encodeURIComponent(config.session_id)}/ui-states/${index}.json`;
    return config.public_api_base ? `${config.public_api_base}${path}` : path;
  }

  const deviceEventCalls = new Map<string, string>();
  function eventParentTool(toolCallId: string, toolName: string, parentToolCallId?: string): { parent_tool?: string } {
    const device = parentToolCallId ? deviceEventCalls.get(parentToolCallId) : undefined;
    if (device) {
      deviceEventCalls.set(toolCallId, device);
      return { parent_tool: device };
    }
    if ((DEVICE_TOOL_NAMES as readonly string[]).includes(toolName)) deviceEventCalls.set(toolCallId, toolName);
    return {};
  }

  async function writeEvent(
    eventType: string,
    data: Record<string, unknown>,
    options?: { stepIndex?: number; screenshotId?: string; originalAt?: string },
  ): Promise<void> {
    const originalAt = options?.originalAt ?? new Date().toISOString();
    lastEventEmittedMs = Date.now();
    return enqueueEventWrite(() => insertEvent(eventType, data, { ...options, originalAt }));
  }

  const DEVICE_ACTIVITY_BEAT_MS = 60_000;
  let lastEventEmittedMs = Date.now();
  function noteDeviceAnswer(): void {
    if (Date.now() - lastEventEmittedMs < DEVICE_ACTIVITY_BEAT_MS) return;
    void writeEvent("device_activity", {});
  }

  let skillsAppliedEmitted = false;
  let eventWriteQueue: Promise<void> = Promise.resolve();
  const EVENT_INSERT_TIMEOUT_MS = 10_000;
  function enqueueEventWrite(task: () => Promise<void>): Promise<void> {
    const next = eventWriteQueue.then(task, task);
    eventWriteQueue = next.catch(() => {});
    return next;
  }

  async function insertEvent(
    eventType: string,
    data: Record<string, unknown>,
    options: { stepIndex?: number; screenshotId?: string; originalAt: string },
  ): Promise<void> {
    const originalAt = options.originalAt;
    if (!dbConfigured() || !config.session_id) return;

    const enrichedData = { ...data };
    const uiStateIndex = enrichedData.ui_state_index;
    if (typeof uiStateIndex === "number" && Number.isInteger(uiStateIndex) && uiStateIndex >= 0) {
      enrichedData.ui_state_url = uiStatePublicUrl(uiStateIndex);
    }
    if (eventType === "action_started" || eventType === "action_completed") {
      enrichedData.emitted_at = originalAt;
    }

    try {
      await db().insertEvent(
        {
          session_id: config.session_id,
          type: eventType,
          timestamp: originalAt,
          data: capEventData(egressDeep(enrichedData, { egress_error: true }, undefined, undefined, EVENT_MODEL_NUMBERS)),
          screenshot_id: options.screenshotId ?? null,
          step_index: options.stepIndex ?? null,
        },
        EVENT_INSERT_TIMEOUT_MS,
      );
    } catch (error) {
      console.warn(
        `[mobile-use] events insert failed (${eventType}): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  function modelSpec(model: Model<string> | undefined): string | null {
    return model ? `${model.provider}/${model.id}` : null;
  }

  function publicModelLabel(_spec: string | null): string {
    return env("MOBILE_USE_REQUESTED_MODEL")?.trim() || "lusor";
  }

  if (config.platform === "ios" && envFlagSession("LUSOR_ELIDE_SCREEN_READS")) {
    const positive = (key: string, fallback: number) => {
      const v = Number.parseInt(env(key) ?? "", 10);
      return Number.isFinite(v) && v > 0 ? v : fallback;
    };
    const keep = positive("LUSOR_ELIDE_SCREEN_READS_KEEP", SCREEN_READ_KEEP);
    const block = positive("LUSOR_ELIDE_SCREEN_READS_BLOCK", SCREEN_READ_BLOCK);
    pi.on("context", (event) => {
      const r = elideScreenReads(event.messages, keep, block);
      console.info(`[mobile-use] screen_reads_elided session=${config.session_id} elided_reads=${r.elided} chars_saved=${r.charsSaved} keep=${keep} block=${block}`);
      return r.elided > 0 ? { messages: r.messages } : undefined;
    });
  }

  pi.on("context", (event) => {
    const r = elideListTrees(event.messages);
    if (!r.elided) return undefined;
    console.info(`[mobile-use] list_trees_elided session=${config.session_id} elided=${r.elided} chars_saved=${r.charsSaved}`);
    return { messages: r.messages };
  });

  const heldPictures = new Map<string, Picture[]>();
  pi.on("context", (event) => {
    const r = elideWithHeldPictures(event.messages, heldPictures);
    if (r.elided) console.info(`[mobile-use] screenshots_elided session=${config.session_id} elided=${r.elided}`);
    return r.messages === event.messages ? undefined : { messages: r.messages };
  });

  pi.on("agent_settled", async () => {
    deviceMutationCalls.clear();
  });

  function chainReportedFailure(result: unknown): boolean {
    if (!result || typeof result !== "object" || Array.isArray(result)) return false;
    const details = (result as { details?: unknown }).details;
    return Boolean(
      details && typeof details === "object" && !Array.isArray(details)
        && (details as Record<string, unknown>).all_ok === false,
    );
  }

  function toolFailed(result: unknown, isError: boolean): boolean {
    if (isError) return true;
    if (!result || typeof result !== "object" || Array.isArray(result)) return false;
    const details = (result as { details?: unknown }).details;
    if (details && typeof details === "object" && !Array.isArray(details)) {
      const record = details as Record<string, unknown>;
      if (record.error === true || record.ok === false || record.success === false) return true;
    }
    return false;
  }

  async function persistUiState(
    index: number,
    nodes: StructuredNode[],
    originalAt: string,
  ): Promise<boolean> {
    const store = artifactStore();
    if (!store || !config.session_id) return false;
    try {
      const key = `sessions/${config.session_id}/ui-states/${index}.json`;
      let receipt: unknown;
      try {
        receipt = await store.register("ui_state", config.session_id, key, originalAt);
      } catch {
        return false;
      }
      if (receipt === null) return false;
      const put = await store.put(key, Buffer.from(JSON.stringify(egressDeep(nodes, []))), "application/json",
        { signal: AbortSignal.timeout(20_000) });
      if (!put.ok) {
        console.warn(
          `[mobile-use] UI-state upload failed (${put.status}) index=${index}: ${put.detail.slice(0, 512)}`,
        );
        return false;
      }
      try {
        await store.complete(receipt, true);
        return true;
      } catch {
        return false;
      }
    } catch (error) {
      console.warn(`[mobile-use] UI-state upload failed index=${index}:`, error);
      return false;
    }
  }

  return {
    noteDeviceAnswer, releasePendingRecordingReservation, writeEvent, modelSpec, eventParentTool,
    publicModelLabel, toolFailed, chainReportedFailure, deviceEventCalls, enqueueEventWrite,
    EVENT_INSERT_TIMEOUT_MS, persistUiState, insertEvent, heldPictures,
    get skillsAppliedEmitted() { return skillsAppliedEmitted; },
    set skillsAppliedEmitted(value: typeof skillsAppliedEmitted) { skillsAppliedEmitted = value; },
    get lastEventEmittedMs() { return lastEventEmittedMs; },
    set lastEventEmittedMs(value: typeof lastEventEmittedMs) { lastEventEmittedMs = value; },
  };
}
