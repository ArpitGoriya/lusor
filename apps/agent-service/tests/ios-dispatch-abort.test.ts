import { describe, expect, test } from "bun:test";
import { createDispatch } from "../src/extensions/mobile-use/dispatch.js";
import type { MobileSession } from "../src/extensions/mobile-use/session.js";

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve(true);
    const onAbort = () => {
      clearTimeout(timer);
      resolve(true);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(false);
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function makeSession(overrides: {
  guardedScreenAction: (req: { verb?: string; signal?: AbortSignal }) => Promise<unknown>;
  waitForPhone?: (signal?: AbortSignal) => Promise<"reconnected" | { code: string; message: string } | undefined>;
  adbPostDelayMs?: number;
}): MobileSession {
  return {
    driver: {
      guardedScreenAction: overrides.guardedScreenAction,
      deviceDetails: async () => null,
      hasOpenIntent: false,
    },
    config: {
      platform: "ios",
      session_id: "s-dispatch-abort",
      stealth_input: false,
      adb_post_delay_ms: overrides.adbPostDelayMs ?? 0,
      own_android: false,
      device_shell: false,
      target_user_id: null,
      device_id: "ios-1",
    },
    deviceClock: { start: () => {}, ready: async () => {}, value: null },
    console: { log: () => {}, info: () => {}, warn: () => {}, error: () => {} },
    injectUserFlag: (cmd: string) => cmd,
    markDeviceMutation: () => {},
    notePostSettleAction: () => {},
    awaitReplayCapturesBeforeMutation: async () => {},
    noteDeviceAnswer: () => {},
    sendIntent: async () => ({ answered: true, reply: {} }),
    knowApp: () => {},
    addTaskApp: () => {},
    launchAnswer: async () => {},
    egress: { scrub: (s: string) => s },
    INJECTED_VERBS: new Set<string>(),
    recoverFromInjectionFailures: async (_v: string, r: unknown) => r,
    screenshotsBlocked: () => false,
    screenshotExposureError: "blocked",
    PHONE_DROP_STATUSES: new Set([404, 502, 503]),
    waitForPhone: overrides.waitForPhone ?? (async () => undefined),
    isReadVerb: (verb: string) => verb === "get_ui_state" || verb === "screenshot",
    PHONE_RECONNECTED: "reconnected",
    deviceMutationVerbs: new Set(["tap", "swipe", "type"]),
    mechanicalRun: false,
    foregroundNow: async () => "",
    captureSeqAtType: 0,
    captureCommitSeq: 0,
    keyboardHint: null,
    deliveredMutations: 0,
    daemonSettleMaxMs: () => 0,
    daemonSettleOf: () => undefined,
    elementIds: { noteAction: () => {} },
    sleepWithAbort: sleepAbortable,
  } as unknown as MobileSession;
}

describe("iOS dispatchTypedVerb abort propagation", () => {
  test("returns immediately without dispatching when signal is already aborted", async () => {
    let calls = 0;
    const session = makeSession({
      guardedScreenAction: async () => {
        calls++;
        return { guarded: true, outcome: { answered: true, reply: { ok: true } } };
      },
    });
    const { dispatchTypedVerb } = createDispatch(session);
    const ac = new AbortController();
    ac.abort();

    const res = await dispatchTypedVerb("get_ui_state", {}, ac.signal);
    expect(res.ok).toBe(false);
    expect(calls).toBe(0);
  });

  test("stops driver_unreachable retry wait immediately when signal aborts", async () => {
    let calls = 0;
    const session = makeSession({
      guardedScreenAction: async () => {
        calls++;
        return {
          guarded: true,
          outcome: { answered: false, status: 503, error: "driver unreachable", failure: "driver_unreachable" },
        };
      },
      waitForPhone: async () => undefined,
    });
    const { dispatchTypedVerb } = createDispatch(session);
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 40);

    const t0 = Date.now();
    const res = await dispatchTypedVerb("get_ui_state", {}, ac.signal);
    const elapsed = Date.now() - t0;

    expect(res.ok).toBe(false);
    expect(calls).toBe(1);
    expect(elapsed).toBeLessThan(300);
  });

  test("does not retry after waitForPhone when signal aborts during reconnect wait", async () => {
    let calls = 0;
    const ac = new AbortController();
    const session = makeSession({
      guardedScreenAction: async () => {
        calls++;
        return {
          guarded: true,
          outcome: { answered: false, status: 503, error: "phone dropped", failure: "device_disconnected" },
        };
      },
      waitForPhone: async (signal) => {
        setTimeout(() => ac.abort(), 30);
        await sleepAbortable(300, signal);
        return "reconnected";
      },
    });
    const { dispatchTypedVerb } = createDispatch(session);

    const t0 = Date.now();
    const res = await dispatchTypedVerb("get_ui_state", {}, ac.signal);
    const elapsed = Date.now() - t0;

    expect(res.ok).toBe(false);
    expect(calls).toBe(1);
    expect(elapsed).toBeLessThan(200);
  });

  test("aborts post-delay sleep cleanly and returns error", async () => {
    const ac = new AbortController();
    const session = makeSession({
      adbPostDelayMs: 5_000,
      guardedScreenAction: async () => {
        setTimeout(() => ac.abort(), 30);
        return { guarded: true, outcome: { answered: true, reply: { ok: true } } };
      },
    });
    const { dispatchTypedVerb } = createDispatch(session);

    const t0 = Date.now();
    const res = await dispatchTypedVerb("get_ui_state", {}, ac.signal);
    const elapsed = Date.now() - t0;

    expect(res.ok).toBe(false);
    expect(elapsed).toBeLessThan(250);
  });
});
