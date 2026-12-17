import { installSystemProbeGate } from "@lusor/local/system-probe";
import { parseUi } from "@lusor/local/typed-task";
import { deviceLockStateFromDetails, startupLockDecision, SYSTEM_UI } from "../../screen-guard.js";
import {
  DEVICE_SNAPSHOT_TOOL, callerInstructions, callerPromptValues, workspaceOwn, isRoutedTurnTool,
} from "./prompt.js";
import type { MobileSession } from "./session.js";

export interface ReplayCaptureReservation {
  screenshotId: string;
  commandId: string;
  stepIndex: number;
  ready: Promise<boolean>;
}

export function registerStartup(mobile: MobileSession) {
  const {
    pi, driver, config, console, transcript, stopSignal, recordHitlAsk, parkState, parkForHuman, env,
    egressToolResult, readEvidence, sourceCorpus, deviceClock, scrapeSpec,
    modelFreeTurn, systemProbeJudge, onJudgeUsage, stopVideoRecordingAtTerminal, doneState,
    extractState, writeEvent, resolveAwakeable,
  } = mobile;

  const INITIAL_SCREEN_WAIT_MS = 2_500;
  const activeScreenReadTool = (): string | undefined => {
    const name = DEVICE_SNAPSHOT_TOOL;
    return pi.getActiveTools().includes(name) ? name : undefined;
  };
  type InitialScreen = { ok: boolean; content: Array<{ type: "text"; text: string }> };
  let startScreenIo: (signal: AbortSignal) => Promise<unknown> = (signal) =>
    driver.guardedScreenRead({ kind: "capture", request: { captureType: "sidecar_get_ui_state", sessionId: config.session_id }, signal });
  let readScreenForModel = async (signal: AbortSignal): Promise<InitialScreen> => {
    const r = await mobile.uiStateResult({ ui: true }, signal);
    return { ok: r.details.error !== true, content: r.content };
  };
  let earlyScreenIo: Promise<unknown> | undefined;
  function takeEarlyScreenIo<T>(): Promise<T> | undefined {
    const io = earlyScreenIo;
    earlyScreenIo = undefined;
    return io as Promise<T> | undefined;
  }
  let initialScreen: { abort: AbortController; signal: AbortSignal } | undefined;
  let initialScreenAsked = false;
  const LOCKED_PHONE_ASK = "The phone screen is locked. Please unlock it and leave it on the home screen, then reply when done.";
  const LOCK_CHECK_MS = 1_500;
  async function phoneIsLocked(signal?: AbortSignal): Promise<boolean> {
    const budget = AbortSignal.timeout(LOCK_CHECK_MS);
    const details = await driver.deviceDetails(signal ? AbortSignal.any([signal, budget]) : budget).catch((error) => {
      console.warn(
        `[mobile-use] the lock check failed for ${config.session_id}; the run starts as before:`,
        error instanceof Error ? error.message : String(error),
      );
      return null;
    });
    const decision = startupLockDecision(details);
    if (decision === "locked") {
      console.info(
        `[lock-check] ${JSON.stringify({
          session_id: config.session_id,
          at: "start",
          record: true,
          device_lock: deviceLockStateFromDetails(details),
        })}`,
      );
      return true;
    }
    if (decision === "unlocked") return false;
    if (config.device_shell) {
      const front = await mobile.foregroundNow(signal).catch(() => "");
      if (front && front !== SYSTEM_UI) return false;
    }
    const verdict = await driver.checkAndroidLockScreen(signal).catch((error) => {
      if (signal?.aborted) throw error;
      return "uncertain" as const;
    });
    const locked = verdict !== "unlocked";
    console.info(
      `[lock-check] ${JSON.stringify({
        session_id: config.session_id,
        at: "start",
        record: false,
        device_lock: deviceLockStateFromDetails(details),
        checker: verdict,
        locked,
      })}`,
    );
    return locked;
  }
  async function parkOnLockedPhone(startPrompt: string): Promise<boolean> {
    if (!transcript || stopSignal?.aborted) return false;
    const relayed = await recordHitlAsk(
      { reason: "the phone screen is locked", question: LOCKED_PHONE_ASK },
      stopSignal ? AbortSignal.any([stopSignal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000),
    );
    if (relayed === null || relayed === "cancelled") return false;
    parkState.pending = { correlationId: relayed.correlationId, secure: false, question: LOCKED_PHONE_ASK };
    try {
      transcript.appendMessage({ role: "user", content: [{ type: "text", text: startPrompt }], timestamp: Date.now() });
    } catch (error) {
      console.error(
        `[mobile-use] could not write the task before parking ${config.session_id}; the run starts as before:`,
        error,
      );
      return false;
    }
    console.info(`[mobile-use] ${config.session_id} starts on a locked phone; asking for the unlock with no model call`);
    await parkForHuman(() => {  });
    return true;
  }
  async function lockParkApplies(): Promise<boolean> {
    if (!config.own_android || !config.device_id) return false;
    if (!config.completion_awakeable_id || !transcript || stopSignal?.aborted) return false;
    return phoneIsLocked(stopSignal);
  }
  let lockedStart: { prompt: string } | null = null;
  pi.on("input", async (event) => {
    if (event.source === "extension" || initialScreenAsked) return { action: "continue" };
    initialScreenAsked = true;
    if (await lockParkApplies()) {
      lockedStart = { prompt: event.text };
      return { action: "continue" };
    }
    const off = ["0", "false", "off"].includes((env("LUSOR_INITIAL_SCREEN") ?? "").trim().toLowerCase());
    if (off || !config.device_id || !activeScreenReadTool() || stopSignal?.aborted) return { action: "continue" };
    const abort = new AbortController();
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(21_000), ...(stopSignal ? [stopSignal] : [])]);
    earlyScreenIo = mobile.screenReaderNow() ? undefined : startScreenIo(signal);
    earlyScreenIo?.catch(() => {  });
    initialScreen = { abort, signal };
    return { action: "continue" };
  });
  pi.on("before_agent_start", async (event) => {
    mobile.preparePromptSnapshotFloor?.();
    const pending = initialScreen;
    initialScreen = undefined;
    if (!pending) return undefined;
    const startedAt = Date.now();
    const name = event.messageType === "user" && !mobile.routedTurn ? activeScreenReadTool() : undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const result = name
      ? await Promise.race([
        readScreenForModel(pending.signal).catch((error) => {
          console.warn("[mobile-use] initial screen read failed:", error instanceof Error ? error.message : String(error));
          return null;
        }),
        new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), INITIAL_SCREEN_WAIT_MS); }),
      ])
      : null;
    clearTimeout(timer);
    earlyScreenIo = undefined;
    if (!name || !result?.ok) {
      pending.abort.abort();
      if (name) console.info(`[mobile-use] no initial screen (${result ? "read failed" : "not read in time"}) ms=${Date.now() - startedAt}`);
      return undefined;
    }
    const shown = egressToolResult({ content: result.content });
    const text = shown.content.map((part) => part.text).join("\n");
    try {
      readEvidence.note(text);
      sourceCorpus.note(text);
      mobile.typedTaskUi = parseUi(text) ?? mobile.typedTaskUi;
      if (mobile.questionGuard?.applies) mobile.questionGuard.observe({ name, args: {} }, text, mobile.questionGuard.screen);
    } catch {}
    const clock = deviceClock.value ? deviceClock.takeLine(mobile.judgeTask) : undefined;
    console.info(`[mobile-use] initial screen in the first request ms=${Date.now() - startedAt}`);
    return {
      message: {
        customType: "lusor-initial-screen",
        content: `${clock ? `${clock}\n` : ""}${name}() was called for you as the task started (protocol step 3); its result, the current screen:\n${text}`,
        display: false,
      },
    };
  });

  let runEntriesFrom: number | undefined;
  pi.on("input", (event, ctx) => {
    if (event.source !== "extension") runEntriesFrom = ctx.sessionManager.getEntries().length;
    return { action: "continue" };
  });
  if (scrapeSpec === null && !mobile.promptCapReached()) {
    installSystemProbeGate(pi, {
      message: config.task,
      judgeOnInput: modelFreeTurn,
      attached: callerInstructions(callerPromptValues(config), env("MOBILE_USE_JUDGE_SKILLS") ?? ""),
      own: workspaceOwn(config.agent_context),
      judge: systemProbeJudge,
      resume: config.recording_resume_after_park && !config.interact_turn,
      sessionId: config.session_id,
      signal: stopSignal,
      onUsage: onJudgeUsage,
      onRoute: async (route) => {
        mobile.routedTurn = route;
        pi.setActiveTools(pi.getActiveTools().filter(isRoutedTurnTool));
        await stopVideoRecordingAtTerminal();
      },
      onRefuse: async ({ reason, summary }) => {
        doneState.completed = true;
        doneState.summary = summary;
        extractState.extractions = [];
        extractState.schema = undefined;
        extractState.summary = undefined;
        extractState.tableTitle = undefined;
        extractState.kind = undefined;
        extractState.labels = undefined;
        extractState.outputMode = "unofficial";
        extractState.answer = undefined;
        writeEvent(reason, { iteration: mobile.iterations }, { stepIndex: mobile.iterations });
        const contract = config.output_schema !== null && config.output_schema !== undefined;
        writeEvent(
          contract ? "session.failed" : "done",
          contract
            ? { reason, iteration: mobile.iterations, summary }
            : {
                summary,
                iteration: mobile.iterations,
                tool_calls_count: mobile.toolCallsCount,
                extractions_count: 0,
                undone_fallback: reason,
              },
          { stepIndex: mobile.iterations },
        );
        if (mobile.awakeableResolved || !config.completion_awakeable_id) {
          await stopVideoRecordingAtTerminal();
          return;
        }
        let completionResult: Awaited<ReturnType<typeof mobile.buildCompletionResult>>;
        if (contract) {
          await stopVideoRecordingAtTerminal();
          completionResult = await mobile.buildCompletionResult("failed", summary, reason);
        } else {
          try {
            completionResult = await mobile.buildCompletionResult("completed", summary);
          } finally {
            await stopVideoRecordingAtTerminal();
          }
        }
        await resolveAwakeable(
          config.control_url,
          config.completion_awakeable_id,
          completionResult,
        );
        mobile.awakeableResolved = true;
      },
    });
  }

  pi.on("input", async () => {
    const start = lockedStart;
    lockedStart = null;
    if (!start || mobile.routedTurn || stopSignal?.aborted) return { action: "continue" };
    return await parkOnLockedPhone(start.prompt) ? { action: "handled" } : { action: "continue" };
  });

  return {
    takeEarlyScreenIo,
    get runEntriesFrom() { return runEntriesFrom; },
    get startScreenIo() { return startScreenIo; },
    set startScreenIo(value: typeof startScreenIo) { startScreenIo = value; },
    get readScreenForModel() { return readScreenForModel; },
    set readScreenForModel(value: typeof readScreenForModel) { readScreenForModel = value; },
  };
}
