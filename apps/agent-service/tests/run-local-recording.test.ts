import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { DeviceDriver } from "@lusor/local/device-driver";
import { parseUiautomatorXml } from "@lusor/local/drivers/uiautomator";
import type { LocalRecordingResult } from "@lusor/local/local-recorder";
import { formatElements } from "@lusor/format";
import { artifactStore } from "../src/artifact-store.js";
import { runLocal, startLocalRunRecording, type LocalRunConfig } from "../src/run-local.js";
import type { RunConfig } from "../src/types.js";

const dir = mkdtempSync(join(tmpdir(), "lusor-recording-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAABAAAAAQBPJcTWAAAAEElEQVR4nGP4y8AARAwQCgAfrgP19hgqWQAAAABJRU5ErkJggg==",
  "base64",
);
const hasFfmpeg = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
const expectedRecordingStatus = hasFfmpeg ? "recorded" : "frames_only";

type Listener = Parameters<AgentSession["subscribe"]>[0];

function fakeSession() {
  const listeners = new Set<Listener>();
  return {
    listeners,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    emit(event: Record<string, unknown>) {
      for (const listener of listeners) listener(event as never);
    },
  };
}

function frames() {
  const calls: number[] = [];
  const streamFrame: DeviceDriver["streamFrame"] = async () => {
    calls.push(Date.now());
    return { answered: true, reply: { data: png, mimeType: "image/png", takenAtMs: Date.now() } };
  };
  return { calls, streamFrame };
}

function playableSeconds(path: string): number {
  const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], { encoding: "utf8" });
  expect(probe.status).toBe(0);
  return Number(probe.stdout.trim());
}

function expectRecordedOutput(recording: LocalRecordingResult | undefined, sessionDir: string) {
  if (hasFfmpeg) {
    expect(recording).toMatchObject({ status: "recorded", method: "frame_capture", videoPath: join(sessionDir, "recording.mp4") });
    expect(playableSeconds(recording!.videoPath!)).toBeGreaterThan(0);
    return;
  }
  expect(recording).toMatchObject({ status: "frames_only", method: "frame_capture", framesDir: join(sessionDir, "frames") });
  expect(recording!.frames).toBeGreaterThan(0);
  expect(readdirSync(recording!.framesDir!).length).toBeGreaterThan(0);
}

function trace(path: string) {
  const text = readFileSync(path, "utf8");
  return { text, json: JSON.parse(text) };
}

function treeDriver(streamFrame: DeviceDriver["streamFrame"]): DeviceDriver {
  const xml = '<hierarchy rotation="0"><node index="0" text="Wi-Fi" resource-id="" class="android.widget.TextView" ' +
    'package="com.android.settings" content-desc="" clickable="true" enabled="true" bounds="[48,400][1032,520]"/></hierarchy>';
  const unsupported = { answered: false as const, status: 501, error: "unsupported", body: "unsupported" };
  const capture: DeviceDriver["capture"] = async () => {
    const nodes = parseUiautomatorXml(xml, { width: 1080, height: 2400 });
    return { answered: true, reply: { snapshot_id: "stub", nodes, ...formatElements(nodes),
      screen_dimensions: "1080x2400", screen_width: 1080, screen_height: 2400 } };
  };
  return {
    dispatch: async ({ verb }) => {
      const outcome = await capture({ captureType: verb });
      return { answered: true, reply: { ok: true, verb, exit_code: 0, error: null, capture: outcome.answered ? outcome.reply : null } };
    },
    capture,
    streamFrame,
    shell: async () => unsupported,
    takeScreenshot: async () => unsupported,
    latestScreenshot: async () => unsupported,
    readScreen: async () => unsupported,
    deviceDetails: async () => ({ device_info: { platform: "android" } }),
    vaultCapability: async () => null,
    foregroundApp: async () => ({ bundleId: "com.android.settings", name: "" }),
    channelShell: async () => unsupported,
    clipboard: async () => unsupported,
    stopRecording: async () => ({ ok: false, status: 501, reply: null }),
    startRecording: async () => ({ ok: false, status: 501, reply: null }),
    holdSavedFrames: async () => ({ ok: false, status: 501, reply: null }),
  };
}

describe("startLocalRunRecording", () => {
  test("writes a playable video and a redacted step trace in one session directory", async () => {
    const session = fakeSession();
    const config: LocalRunConfig = { task: "sign in", platform: "ios", serial: "00008110-TEST", artifactDir: join(dir, "ok") };
    const recorder = startLocalRunRecording({ config, sessionId: "run-ok", driver: frames(), tuning: { fps: 10 } }, session);
    session.emit({ type: "tool_execution_start", toolCallId: "c1", toolName: "type_secret", args: { text: "hunter2" } });
    session.emit({ type: "tool_execution_end", toolCallId: "c1", toolName: "type_secret", isError: false,
      result: { content: [{ type: "text", text: "typed hunter2" }] } });
    session.emit({ type: "tool_execution_start", toolCallId: "c2", toolName: "tap", args: { x: 10, y: 20 } });
    session.emit({ type: "tool_execution_end", toolCallId: "c2", toolName: "tap", isError: false, result: { content: [{ type: "text", text: "tapped" }] } });
    await Bun.sleep(500);

    const { recording, stepsPath } = await recorder.finish({ status: "resolved", payload: { status: "completed", message: "signed in" } });
    const sessionDir = join(config.artifactDir, "sessions", "run-ok");
    expect(session.listeners.size).toBe(0);
    expectRecordedOutput(recording, sessionDir);
    expect(stepsPath).toBe(join(sessionDir, "steps.json"));
    const { text, json } = trace(stepsPath!);
    expect(text).not.toContain("hunter2");
    expect(json).toMatchObject({ sessionId: "run-ok", platform: "ios", task: "sign in", status: "completed", recording: { status: expectedRecordingStatus } });
    expect(json.error).toBeUndefined();
    expect(json.steps).toMatchObject([
      { seq: 1, tool: "type_secret", args: { text: "[REDACTED]" }, ok: true, summary: "[REDACTED]" },
      { seq: 2, tool: "tap", args: { x: 10, y: 20 }, ok: true, summary: "tapped" },
    ]);
  });

  test("a run that throws still stops, unsubscribes and writes a failed trace", async () => {
    const adbCalled = join(dir, "adb-called");
    const adbPath = join(dir, "adb");
    writeFileSync(adbPath, `#!/bin/sh\ntouch "${adbCalled}"\nexit 1\n`, { mode: 0o755 });
    const session = fakeSession();
    const config: LocalRunConfig = { task: "open settings", platform: "android", serial: "local", artifactDir: join(dir, "failed") };
    const recorder = startLocalRunRecording({ config, sessionId: "run-failed", driver: frames(), tuning: { fps: 10, adbPath } }, session);
    session.emit({ type: "tool_execution_start", toolCallId: "c1", toolName: "swipe", args: { direction: "up" } });
    session.emit({ type: "tool_execution_end", toolCallId: "c1", toolName: "swipe", isError: true, result: { content: [{ type: "text", text: "device lost" }] } });

    const stopped = await recorder.stop();
    session.emit({ type: "tool_execution_start", toolCallId: "c2", toolName: "tap", args: {} });
    const { recording, stepsPath } = await recorder.finish({ status: "rejected", reason: "the phone went away" });

    const sessionDir = join(config.artifactDir, "sessions", "run-failed");
    expect(session.listeners.size).toBe(0);
    expect(recording).toBe(stopped);
    expectRecordedOutput(recording, sessionDir);
    const { json } = trace(stepsPath!);
    expect(json).toMatchObject({ status: "failed", error: "the phone went away", recording: { status: expectedRecordingStatus } });
    expect(json.steps).toMatchObject([{ seq: 1, tool: "swipe", ok: false, error: "device lost" }]);
    expect(existsSync(adbCalled)).toBe(false);
  });
});

describe("runLocal", () => {
  const request = (): Partial<RunConfig> => ({ interact_direct: [{ type: "state" }], interact_formats: ["markdown"] });

  test("a recorded run returns its video and step trace", async () => {
    const { calls, streamFrame } = frames();
    const outcome = await runLocal({ task: "read the screen", driver: treeDriver(streamFrame), artifactDir: join(dir, "run"),
      silent: true, record: true, recording: { fps: 10 }, request: request() });
    const sessionDir = dirname(outcome.stepsPath!);
    expect(outcome).toMatchObject({ status: "resolved", payload: { status: "completed" } });
    expect(calls.length).toBeGreaterThan(0);
    expectRecordedOutput(outcome.recording, sessionDir);
    expect(trace(outcome.stepsPath!).json).toMatchObject({ status: "completed", task: "read the screen", recording: { status: expectedRecordingStatus } });
    const mode = (path: string) => statSync(path).mode & 0o777;
    if (hasFfmpeg) {
      expect([mode(sessionDir), mode(outcome.recording!.videoPath!), mode(outcome.stepsPath!)]).toEqual([0o700, 0o600, 0o600]);
    } else {
      const frameFiles = readdirSync(outcome.recording!.framesDir!);
      expect([mode(sessionDir), mode(outcome.recording!.framesDir!), mode(join(outcome.recording!.framesDir!, frameFiles[0]!)), mode(outcome.stepsPath!)]).toEqual([0o700, 0o700, 0o600, 0o600]);
    }
  });

  test("a recorded run that fails still finishes its video and writes a failed trace", async () => {
    const { streamFrame } = frames();
    const driver = treeDriver(streamFrame);
    driver.capture = async () => { throw new Error("device lost"); };
    const outcome = await runLocal({ task: "read the screen", driver, artifactDir: join(dir, "run-failed"),
      silent: true, record: true, recording: { fps: 10 }, request: request() });
    expectRecordedOutput(outcome.recording, dirname(outcome.stepsPath!));
    expect(trace(outcome.stepsPath!).json).toMatchObject({ status: "failed", error: expect.stringContaining("device lost"), recording: { status: expectedRecordingStatus } });
  });

  test("a recorder that cannot start still runs the task and writes its trace", async () => {
    const { streamFrame } = frames();
    const outcome = await runLocal({ task: "read the screen", driver: treeDriver(streamFrame), artifactDir: join(dir, "no-adb"),
      platform: "android", serial: "emulator-5554", silent: true, record: true, recording: { adbPath: "" }, request: request() });
    expect(outcome).toMatchObject({ status: "resolved", payload: { status: "completed" },
      recording: { status: "failed", method: "adb_screenrecord", durationMs: 0 } });
    expect(outcome.recording!.reason).toBeTruthy();
    expect(trace(outcome.stepsPath!).json).toMatchObject({ status: "completed", recording: { status: "failed" } });
  });

  test("refuses a run that starts while another is running, then runs the next", async () => {
    const run = (name: string) => runLocal({ task: "read the screen", driver: treeDriver(frames().streamFrame), artifactDir: join(dir, name),
      silent: true, request: request() });
    const hostStore = artifactStore();
    const first = run("first");
    await expect(run("overlap")).rejects.toThrow("another local run is still running in this process");
    expect(await first).toMatchObject({ status: "resolved", payload: { status: "completed" } });
    expect(artifactStore()).toBe(hostStore);
    expect(await run("next")).toMatchObject({ status: "resolved", payload: { status: "completed" } });
  });

  test("an unrecorded run takes no frames and returns no recording", async () => {
    const { calls, streamFrame } = frames();
    const outcome = await runLocal({ task: "read the screen", driver: treeDriver(streamFrame), artifactDir: join(dir, "plain"),
      silent: true, request: request() });
    expect(outcome).toMatchObject({ status: "resolved", payload: { status: "completed" } });
    expect(outcome.recording).toBeUndefined();
    expect(outcome.stepsPath).toBeUndefined();
    expect(calls).toEqual([]);
  });
});
