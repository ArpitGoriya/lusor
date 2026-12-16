import { db, dbConfigured } from "../../db.js";
import { judgeMode } from "@lusor/local/judge";
import { artifactStore } from "../../artifact-store.js";
import { checkScreen, screenCheckLine } from "@lusor/local/screen-check";
import type { ReplayCaptureReservation } from "./startup.js";
import type { MobileSession } from "./session.js";

export function createReplay(mobile: MobileSession) {
  const {
    screenshotsBlocked, screenshotExposureError, pendingReplayCaptures, driver, config, console,
    noteDeviceAnswer, journal, replayCaptureEnabled, onJudgeUsage, pi, screenshotSink,
    offerScreenshot, enqueueEventWrite, insertEvent,
  } = mobile;

  function requestScreenshot(
    signal?: AbortSignal,
    commandId?: string,
  ): Promise<{ ok: boolean; commandId: string | null; error?: string }> {
    if (screenshotsBlocked()) {
      return Promise.resolve({ ok: false, commandId: commandId ?? null, error: screenshotExposureError });
    }
    const request = performScreenshotRequest(signal, commandId);
    const ready = request.then((result) => result.ok);
    pendingReplayCaptures.add(ready);
    void ready.then(
      () => pendingReplayCaptures.delete(ready),
      () => pendingReplayCaptures.delete(ready),
    );
    return request;
  }

  async function performScreenshotRequest(
    signal?: AbortSignal,
    commandId?: string,
  ): Promise<{ ok: boolean; commandId: string | null; error?: string }> {
    try {
      const outcome = await driver.guardedScreenRead({
        kind: "take_screenshot",
        request: { sessionId: config.session_id || undefined, commandId },
        signal,
      });
      if (!outcome.answered) {
        console.warn(
          `[mobile-use] screenshot request failed HTTP ${outcome.status}: ${outcome.body.slice(0, 256)}`,
        );
        return { ok: false, commandId: commandId ?? null };
      }
      noteDeviceAnswer();
      const body = outcome.reply;
      if (body?.ok !== true) {
        console.warn("[mobile-use] screenshot request lacked an explicit success acknowledgement");
        return { ok: false, commandId: commandId ?? null };
      }
      const resolvedCommandId = typeof body.command_id === "string" ? body.command_id : commandId ?? null;
      if (screenshotsBlocked()) {
        return { ok: false, commandId: resolvedCommandId, error: screenshotExposureError };
      }
      return { ok: true, commandId: resolvedCommandId };
    } catch (e) {
      console.warn(
        "[mobile-use] screenshot request failed:",
        e instanceof Error ? e.name : "unknown error",
      );
      return { ok: false, commandId: commandId ?? null };
    }
  }

  function allocateReplayStepIndex(): number {
    const stepIndex = mobile.nextReplayStepIndex++;
    journal("mobile-use-replay-frame-reservation", { step_index: stepIndex });
    return stepIndex;
  }

  const SCREEN_CHECK_FETCH_WINDOW_MS = 5_000;
  const SCREEN_CHECK_FETCH_RETRY_MS = 250;
  let screenCheckInFlight = false;
  let landedFrameSeq = 0;
  let pendingScreenCheckLine: { frameSeq: number; line: string } | null = null;

  function screenshotKey(commandId: string): string {
    return `sessions/${config.session_id}/screenshots/${commandId}.png`;
  }

  async function fetchReplayFrame(commandId: string): Promise<{ data: Buffer } | { error: string }> {
    const store = artifactStore();
    if (!store || !config.session_id) return { error: "store_unavailable" };
    const deadline = Date.now() + SCREEN_CHECK_FETCH_WINDOW_MS;
    const signal = AbortSignal.timeout(SCREEN_CHECK_FETCH_WINDOW_MS);
    for (;;) {
      const response = await store.get(screenshotKey(commandId), { signal, retry: false });
      if (response.ok) return { data: response.data };
      if (response.status !== 404) return { error: `http_${response.status}` };
      if (Date.now() + SCREEN_CHECK_FETCH_RETRY_MS > deadline) return { error: "frame_not_uploaded" };
      await new Promise((resolve) => setTimeout(resolve, SCREEN_CHECK_FETCH_RETRY_MS));
    }
  }

  function startScreenCheck(reservation: ReplayCaptureReservation, tool: string): void {
    const mode = judgeMode("SCREEN_CHECK");
    if (mode === "off") return;
    const { stepIndex, commandId } = reservation;
    const logFields = { session_id: config.session_id, step: stepIndex, command_id: commandId, tool };
    const skip = (error: string) =>
      console.info(`[judge] ${JSON.stringify({ judge: "screen_check", ...logFields, ok: false, error })}`);
    void reservation.ready.then(async (landed) => {
      if (!landed) return;
      const frameSeq = ++landedFrameSeq;
      if (screenCheckInFlight) return skip("skipped_in_flight");
      if (screenshotsBlocked() || !replayCaptureEnabled()) return skip("skipped_screenshots_blocked");
      screenCheckInFlight = true;
      try {
        const started = Date.now();
        const frame = await fetchReplayFrame(commandId);
        const fetchMs = Date.now() - started;
        if ("error" in frame) return skip(frame.error);
        if (screenshotsBlocked()) return skip("skipped_screenshots_blocked");
        const result = await checkScreen(
          { mimeType: "image/png", data: frame.data.toString("base64") },
          { ...logFields, fetch_ms: fetchMs },
          () => !screenshotsBlocked(),
          onJudgeUsage,
        );
        if (!result || mobile.judgeSessionClosed) return;
        try {
          journal("lusor-judge-screen-check", {
            step_index: stepIndex,
            command_id: commandId,
            tool,
            mode,
            probabilities: Object.fromEntries(
              Object.entries(result.probabilities).map(([id, p]) => [id, Number(p.toFixed(3))]),
            ),
            latency_ms: result.latencyMs,
            fetch_ms: fetchMs,
            model: result.model,
            input_tokens: result.inputTokens,
          });
        } catch (error) {
          console.warn("[mobile-use] screen check not journaled:", String(error).slice(0, 200));
        }
        if (mode !== "on" || frameSeq !== landedFrameSeq) return;
        const line = screenCheckLine(stepIndex, tool, result.probabilities);
        pendingScreenCheckLine = line ? { frameSeq, line } : null;
      } catch {
        skip("exception");
      } finally {
        screenCheckInFlight = false;
      }
    }, () => {});
  }

  pi.on("tool_result", (event) => {
    const pending = pendingScreenCheckLine;
    if (!pending || event.parentToolCallId) return;
    pendingScreenCheckLine = null;
    if (pending.frameSeq !== landedFrameSeq || screenshotsBlocked()) return;
    return {
      content: [...event.content, { type: "text" as const, text: pending.line }],
      structuredContent: event.structuredContent,
    };
  });

  function offerReplayFrame(reservation: ReplayCaptureReservation, tool: string, toolCallId?: string): void {
    if (!screenshotSink) return;
    void reservation.ready.then((landed) => {
      if (!landed || !replayCaptureEnabled()) return;
      offerScreenshot({
        source: "replay_frame",
        tool,
        toolCallId,
        stepIndex: reservation.stepIndex,
        load: async () => {
          if (screenshotsBlocked()) return null;
          const frame = await fetchReplayFrame(reservation.commandId);
          if ("error" in frame || screenshotsBlocked()) return null;
          return { data: frame.data, mimeType: "image/png" };
        },
      });
    }, () => {});
  }

  function reserveReplayCapture(
    preallocatedStepIndex: number | undefined,
    tool: string,
    toolCallId?: string,
  ): ReplayCaptureReservation {
    const originalAt = new Date().toISOString();
    const screenshotId = crypto.randomUUID();
    const commandId = crypto.randomUUID();
    const stepIndex = preallocatedStepIndex ?? allocateReplayStepIndex();
    console.info(`[mobile-use] replay frame reserved step=${stepIndex}`);

    const ready = (async () => {
      if (!dbConfigured() || !config.session_id) {
        console.warn(
          `[mobile-use] replay frame dropped step=${stepIndex}: database/session unavailable`,
        );
        return false;
      }
      try {
        await db().insertScreenshot({
          id: screenshotId,
          session_id: config.session_id,
          command_id: commandId,
          object_key: `pending://${config.session_id}/${commandId}`,
          timestamp: originalAt,
          step_index: stepIndex,
        });
      } catch (error) {
        console.warn(
          `[mobile-use] replay frame row insert failed step=${stepIndex}: ${error instanceof Error ? error.message : String(error)}`,
        );
        return false;
      }
      if (!replayCaptureEnabled()) {
        await db().deleteScreenshot(screenshotId).catch(() => {});
        console.warn(
          `[mobile-use] replay frame dropped step=${stepIndex}: secret exposure preceded PNG request`,
        );
        return false;
      }
      const { ok } = await requestScreenshot(undefined, commandId);
      if (!ok) {
        console.warn(
          `[mobile-use] replay frame capture dropped step=${stepIndex} command_id=${commandId}`,
        );
      }
      return ok;
    })();
    pendingReplayCaptures.add(ready);
    void ready.then(
      () => pendingReplayCaptures.delete(ready),
      () => pendingReplayCaptures.delete(ready),
    );

    const reservation = { screenshotId, commandId, stepIndex, ready };
    startScreenCheck(reservation, tool);
    offerReplayFrame(reservation, tool, toolCallId);
    return reservation;
  }

  const REPLAY_EVENT_FRAME_WAIT_MS = 5_000;

  function writeEventWithReplayFrame(
    eventType: string,
    data: Record<string, unknown>,
    capture: ReplayCaptureReservation,
    stepIndex: number = capture.stepIndex,
  ): Promise<void> {
    const originalAt = new Date().toISOString();
    const replayData = {
      ...data,
      screenshot_command_id: capture.commandId,
    };
    return enqueueEventWrite(async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const ready = await Promise.race([
        capture.ready.catch(() => false),
        new Promise<false>((resolve) => {
          timer = setTimeout(() => resolve(false), REPLAY_EVENT_FRAME_WAIT_MS);
        }),
      ]);
      clearTimeout(timer);
      if (!ready) {
        await insertEvent(eventType, replayData, { stepIndex, originalAt });
        return;
      }
      await insertEvent(eventType, replayData, {
        stepIndex,
        screenshotId: capture.screenshotId,
        originalAt,
      });
    });
  }

  return {
    allocateReplayStepIndex, reserveReplayCapture, writeEventWithReplayFrame, requestScreenshot,
    screenshotKey,
  };
}
