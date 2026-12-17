import { db, dbConfigured } from "../../db.js";
import { HARD_MAX_RECORDING_SECONDS, recordingFinalized } from "./registry.js";
import type { MobileSession } from "./session.js";

export function createRecording(mobile: MobileSession) {
  const {
    config, driver, console,
  } = mobile;

  const recordingControlTimeoutMs = 50_000;
  let videoLifecycleTail: Promise<void> = Promise.resolve();
  const recordingBudgetSeconds = config.recording_max_duration_secs > 0
    ? config.recording_max_duration_secs
    : config.recording_reserved_seconds > 0
      ? config.recording_reserved_seconds
      : 30 * 60;
  const recordingStartedAt: number = Date.now();
  const sessionStartedAt: number = mobile.openedAt ?? recordingStartedAt;
  const recordingBudgetDeadlineMs: number = recordingStartedAt + recordingBudgetSeconds * 1_000;

  function queueVideoLifecycle<T>(operation: () => Promise<T>): Promise<T> {
    const queued = videoLifecycleTail.then(operation, operation);
    videoLifecycleTail = queued.then(() => undefined, () => undefined);
    return queued;
  }

  async function stopVideoRecording(
    reason: "park" | "session_ended",
  ): Promise<void> {
    if (!config.recording_enabled) return;
    if (!config.device_id || !config.session_id) return;
    return queueVideoLifecycle(async () => {
      const response = await driver.stopRecording(
        { sessionId: config.session_id, executionId: config.execution_id, reason },
        AbortSignal.timeout(recordingControlTimeoutMs),
      );
      const body = response.reply;
      if (
        !response.ok ||
        (body?.status !== "stopped" && body?.status !== "not_recording")
      ) {
        throw Object.assign(
          new Error(`video stop failed: HTTP ${response.status}, status=${body?.status ?? "unknown"}`),
          { deviceError: body?.error },
        );
      }
      if (body.status === "not_recording" && reason !== "park") {
        await mobile.releasePendingRecordingReservation();
      }
      console.info(
        `[mobile-use] video recording stop acknowledged (${reason}, ${body.status})`,
      );
    });
  }

  function resumeVideoRecordingAfterRestart(signal?: AbortSignal): Promise<void> {
    const reservedSeconds = config.recording_reserved_seconds;
    const maxSeconds = config.recording_max_duration_secs > 0
      ? Math.min(config.recording_max_duration_secs, HARD_MAX_RECORDING_SECONDS)
      : HARD_MAX_RECORDING_SECONDS;
    const request = {
      sessionId: config.session_id, executionId: config.execution_id,
      maxDurationMs: maxSeconds * 1_000, reservationWindowMs: reservedSeconds * 1_000,
      stopReasonOnTimeout: reservedSeconds < maxSeconds ? "pool_exhausted" : "timeout",
    } as const;
    const start = () => driver.startRecording(request, AbortSignal.timeout(recordingControlTimeoutMs)).catch((error: unknown) => {
      console.warn("[mobile-use] recording resume after a restart got no answer:", error);
      return null;
    });
    return queueVideoLifecycle(async () => {
      let outcome = await start();
      if ((!outcome || outcome.status >= 500) && !signal?.aborted) {
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        outcome = await start();
      }
      const answer = outcome?.ok ? outcome.reply : null;
      if (answer?.status === "recording" || answer?.status === "starting") {
        writeRecordingMarker("recording_resumed", "device_restart");
        return;
      }
      const reason = answer?.status === "not_started" && answer.reason ? answer.reason : "resume_failed";
      console.warn(`[mobile-use] recording did not resume after the phone restarted (${reason}, HTTP ${outcome?.status ?? "none"}); the rest of the run is unrecorded`);
      writeRecordingMarker("recording_ended", reason);
      config.recording_enabled = false;
    });
  }

  let recordingMarkerTail: Promise<void> = Promise.resolve();
  function writeRecordingMarker(
    eventType: "recording_paused" | "recording_resumed" | "recording_ended",
    reason: string,
  ): void {
    recordingMarkerTail = recordingMarkerTail.then(() =>
      mobile.writeEvent(eventType, { reason }),
    );
  }

  async function readRecordingStopReason(): Promise<string | null> {
    let stopReason: string | null;
    stopReason = await db().recordingStopReason(config.session_id, config.device_id, recordingControlTimeoutMs);
    return stopReason;
  }
  async function parkedReservationState(
    stopError: unknown,
  ): Promise<{ reason: string; ended: boolean } | null> {
    if (!config.recording_enabled || !dbConfigured()) return null;
    try {
      const reason = await readRecordingStopReason();
      if (reason === "park_pending" || reason === "park_reserved") return { reason, ended: false };
      const deviceError = (stopError as { deviceError?: unknown } | null)?.deviceError;
      if (recordingFinalized(reason) && deviceError === "parked recording reservation could not be retained") {
        return { reason, ended: true };
      }
      return null;
    } catch (error) {
      console.warn("[mobile-use] reservation read after a failed park pause failed:", error);
      return null;
    }
  }
  let terminalParked = false;
  async function followupPendingAtTerminal(): Promise<boolean> {
    if (terminalParked) return true;
    if (!config.recording_enabled || !config.device_id || !config.session_id || !dbConfigured()) return false;
    try {
      return await db().followupQueuedPending(config.session_id, 5_000);
    } catch (error) {
      console.warn("[mobile-use] queued follow-up read failed; ending the recording:", error);
      return false;
    }
  }
  async function stopVideoRecordingAtTerminal(): Promise<void> {
    try {
      if (config.park_recording_on_complete) {
        await stopVideoRecording("park");
        return;
      }
      if (await followupPendingAtTerminal()) {
        const first = !terminalParked;
        terminalParked = true;
        await stopVideoRecording("park");
        if (first) writeRecordingMarker("recording_paused", "park");
        return;
      }
      await stopVideoRecording("session_ended");
    } catch (error) {
      console.error("[mobile-use] terminal video stop failed:", error);
    }
  }
  function requestTerminalVideoStop(): void {
    void stopVideoRecordingAtTerminal();
  }

  return {
    recordingControlTimeoutMs, requestTerminalVideoStop, writeRecordingMarker, stopVideoRecording,
    parkedReservationState, stopVideoRecordingAtTerminal, recordingStartedAt, sessionStartedAt, recordingBudgetDeadlineMs,
    readRecordingStopReason, resumeVideoRecordingAfterRestart,
  };
}
