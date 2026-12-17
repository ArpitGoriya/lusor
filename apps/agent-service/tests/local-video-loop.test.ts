import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as photon from "@silvia-odwyer/photon-node";
import type { DeviceDriver, FrameOutcome } from "@lusor/local/device-driver";
import {
  decodeFrameRgba,
  localVideoLoopProfile,
  watchLocalVideoLoop,
  type DecodedRgbaFrame,
} from "../src/local-video-loop.js";
import { runLocalVideoScrape } from "../src/local-video-scrape.js";
import type { AudioFeatures, PlaybarTone } from "../src/video-types.js";

const dir = mkdtempSync(join(tmpdir(), "lusor-local-loop-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function solidRgba(width: number, height: number, r: number, g: number, b: number): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = r;
    rgba[i + 1] = g;
    rgba[i + 2] = b;
    rgba[i + 3] = 255;
  }
  return rgba;
}

function paintPlaybarFrame(
  width: number,
  height: number,
  progress: number,
  rowFrac: number,
  tone: PlaybarTone,
): Uint8Array {
  const rgba = solidRgba(width, height, 24, 24, 28);
  const yCenter = Math.round(rowFrac * height);
  const left = Math.floor(0.02 * width);
  const right = Math.floor(0.98 * width);
  const split = Math.floor(left + (right - left) * progress);

  for (let y = yCenter; y <= yCenter + 1; y++) {
    for (let x = left; x < right; x++) {
      const idx = (y * width + x) * 4;
      const played = x < split;
      if (tone === "red") {
        rgba[idx] = played ? 245 : 70;
        rgba[idx + 1] = played ? 20 : 65;
        rgba[idx + 2] = played ? 20 : 65;
      } else {
        rgba[idx] = played ? 240 : 65;
        rgba[idx + 1] = played ? 240 : 65;
        rgba[idx + 2] = played ? 240 : 65;
      }
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

function encodePng(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const img = new photon.PhotonImage(rgba, width, height);
  try {
    return img.get_bytes();
  } finally {
    img.free();
  }
}

function makeAudioFeatures(fromMs: number, count: number, pattern: "opening" | "different"): AudioFeatures {
  const hopMs = 50;
  const bands = 6;
  const frames = Array.from({ length: count }, (_, i) => {
    const phase = pattern === "opening" ? i * 0.45 : i * 0.9 + 2.1;
    const e = Array.from({ length: bands }, (_, b) =>
      pattern === "opening"
        ? Math.sin(phase + b * 0.7) * 0.5 + 0.5
        : Math.cos(phase * 1.7 - b * 1.3) * 0.5 + 0.5,
    );
    return { atMs: fromMs + i * hopMs, rms: 0.12, e };
  });
  return { hopMs, bands, fromMs, sampleRate: 16_000, frames };
}

function minimalPlayableMp4(): Buffer {
  const ftyp = Buffer.from([0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]);
  const moov = Buffer.from([0, 0, 0, 16, 0x6d, 0x6f, 0x6f, 0x76, 0, 0, 0, 8, 0x6d, 0x76, 0x68, 0x64]);
  return Buffer.concat([ftyp, moov]);
}

function createFakeFfmpeg(root: string, pngBytes: Uint8Array): string {
  const mp4Fixture = join(root, "fixture.mp4");
  const pngFixture = join(root, "fixture.png");
  const ffmpegPath = join(root, "fake-ffmpeg.sh");
  writeFileSync(mp4Fixture, minimalPlayableMp4());
  writeFileSync(pngFixture, pngBytes);
  writeFileSync(
    ffmpegPath,
    `#!/bin/sh
out=""
for arg in "$@"; do
  out="$arg"
done
case "$out" in
  *.png) cp "${pngFixture}" "$out" ;;
  *) cp "${mp4Fixture}" "$out" ;;
esac
exit 0
`,
    { mode: 0o755 },
  );
  return ffmpegPath;
}

describe("localVideoLoopProfile", () => {
  test("resolves playbar specs for TikTok, Instagram Reels, YouTube Shorts, and thumbnail fallback for other apps", () => {
    expect(localVideoLoopProfile("tiktok").playbar?.tone).toBe("bright");
    expect(localVideoLoopProfile("com.zhiliaoapp.musically").playbar?.tone).toBe("bright");
    expect(localVideoLoopProfile("instagram").playbar?.tone).toBe("bright");
    expect(localVideoLoopProfile("com.burbn.instagram").playbar?.tone).toBe("bright");
    expect(localVideoLoopProfile("youtube").playbar?.tone).toBe("red");
    expect(localVideoLoopProfile("com.google.ios.youtube").playbar?.tone).toBe("red");
    expect(localVideoLoopProfile("com.example.other").playbar).toBeUndefined();
    expect(localVideoLoopProfile(undefined).playbar).toBeUndefined();
  });
});

describe("watchLocalVideoLoop", () => {
  test("playbar wrap triggers early stopSignal using real Photon PNG decoding", async () => {
    const width = 120;
    const height = 200;
    const progresses = [0.1, 0.2, 0.3, 0.45, 0.6, 0.78, 0.9, 0.08, 0.16, 0.25];
    const encodedFrames = progresses.map((p, i) => ({
      atMs: i * 500,
      png: encodePng(paintPlaybarFrame(width, height, p, 0.91, "bright"), width, height),
    }));

    let idx = 0;
    const watchAbort = new AbortController();
    const stopController = new AbortController();
    const result = await watchLocalVideoLoop({
      appId: "tiktok",
      stopController,
      signal: watchAbort.signal,
      pollIntervalMs: 0,
      streamFrame: async (): Promise<FrameOutcome> => {
        if (idx >= encodedFrames.length) {
          watchAbort.abort();
          return { answered: false, status: 503, body: "done" };
        }
        const current = encodedFrames[idx++]!;
        return {
          answered: true,
          reply: { data: current.png, mimeType: "image/png", takenAtMs: current.atMs },
        };
      },
      decodeFrame: decodeFrameRgba,
    });

    expect(stopController.signal.aborted).toBe(true);
    expect(result).toMatchObject({ stopped: true, source: "playbar" });
    expect(result.stoppedAtMs).toBeLessThanOrEqual(4500);
  });

  test("playbar-less video stops on visual opening return when hasOpeningAudio is false", async () => {
    const width = 64;
    const height = 64;
    const lumSeq = [20, 80, 150, 220, 50, 120, 190, 20, 80, 150];
    let idx = 0;
    const watchAbort = new AbortController();
    const stopController = new AbortController();
    const result = await watchLocalVideoLoop({
      appId: "com.example.video",
      stopController,
      signal: watchAbort.signal,
      pollIntervalMs: 0,
      streamFrame: async (): Promise<FrameOutcome> => {
        if (idx >= lumSeq.length) {
          watchAbort.abort();
          return { answered: false, status: 503, body: "done" };
        }
        const i = idx++;
        return {
          answered: true,
          reply: { data: new Uint8Array([lumSeq[i]!]), mimeType: "image/png", takenAtMs: i * 500 },
        };
      },
      decodeFrame: async (bytes): Promise<DecodedRgbaFrame> => {
        const v = bytes[0]!;
        return { rgba: solidRgba(width, height, v, v, v), width, height };
      },
    });

    expect(stopController.signal.aborted).toBe(true);
    expect(result).toMatchObject({ stopped: true, source: "visual", audioCorr: null, rejectedCutbacks: 0 });
    expect(result.stoppedAtMs).toBe(4000);
  });

  test("audio-confirmed visual return stops with visual_audio and rejects mismatched chorus cutback", async () => {
    const width = 64;
    const height = 64;
    const lumSeq = [20, 80, 150, 220, 50, 120, 20, 80, 110, 185, 60, 130, 20, 80, 150];
    let idx = 0;
    const watchAbort = new AbortController();
    const stopController = new AbortController();

    const result = await watchLocalVideoLoop({
      appId: "com.example.music",
      stopController,
      signal: watchAbort.signal,
      pollIntervalMs: 0,
      streamFrame: async (): Promise<FrameOutcome> => {
        if (idx >= lumSeq.length) {
          watchAbort.abort();
          return { answered: false, status: 503, body: "done" };
        }
        const i = idx++;
        return {
          answered: true,
          reply: { data: new Uint8Array([lumSeq[i]!]), mimeType: "image/png", takenAtMs: i * 500 },
        };
      },
      decodeFrame: async (bytes): Promise<DecodedRgbaFrame> => {
        const v = bytes[0]!;
        return { rgba: solidRgba(width, height, v, v, v), width, height };
      },
      audioFeatures: async (fromMs, toMs) => {
        const count = Math.max(30, Math.ceil((toMs - fromMs) / 50));
        if (fromMs <= 0 && toMs <= 2000) {
          return makeAudioFeatures(0, 30, "opening");
        }
        if (fromMs < 4500) {
          return makeAudioFeatures(fromMs, count, "different");
        }
        return makeAudioFeatures(6000, 36, "opening");
      },
    });

    expect(stopController.signal.aborted).toBe(true);
    expect(result.stopped).toBe(true);
    expect(result.source).toBe("visual_audio");
    expect(result.rejectedCutbacks).toBe(1);
    expect(result.audioCorr).toBeGreaterThanOrEqual(0.58);
    expect(result.stoppedAtMs).toBe(6500);
  });

  test("falls back cleanly to ceiling when no loop is detected or streamFrame errors", async () => {
    let calls = 0;
    const watchAbort = new AbortController();
    const stopController = new AbortController();

    const result = await watchLocalVideoLoop({
      appId: "tiktok",
      stopController,
      signal: watchAbort.signal,
      pollIntervalMs: 0,
      streamFrame: async (): Promise<FrameOutcome> => {
        calls++;
        if (calls >= 5) watchAbort.abort();
        throw new Error("transient frame timeout");
      },
    });

    expect(stopController.signal.aborted).toBe(false);
    expect(result).toEqual({
      stopped: false,
      source: null,
      stoppedAtMs: null,
      samples: 0,
      rejectedCutbacks: 0,
      audioCorr: null,
    });
  });
});

describe("runLocalVideoScrape loop integration", () => {
  test("stops a local TikTok video scrape early when the playbar wraps instead of waiting for maxSecondsPerVideo", async () => {
    const sub = mkdtempSync(join(dir, "scrape-"));
    const width = 120;
    const height = 200;
    const progresses = [0.1, 0.2, 0.3, 0.45, 0.6, 0.78, 0.9, 0.08, 0.16, 0.25];
    const encodedFrames = progresses.map((p) =>
      encodePng(paintPlaybarFrame(width, height, p, 0.91, "bright"), width, height),
    );
    const ffmpegPath = createFakeFfmpeg(sub, encodedFrames[0]!);

    const startedAt = Date.now();
    const unsupported = { answered: false as const, status: 501, error: "unsupported", body: "unsupported" };
    const driver: DeviceDriver = {
      dispatch: async ({ verb }) => ({
        answered: true,
        reply: { ok: true, verb, exit_code: 0, error: null, capture: null },
      }),
      capture: async () => unsupported,
      streamFrame: async () => {
        const elapsedMs = Date.now() - startedAt;
        const step = Math.min(encodedFrames.length - 1, Math.floor(elapsedMs / 80));
        return {
          answered: true,
          reply: { data: encodedFrames[step]!, mimeType: "image/png", takenAtMs: step * 500 },
        };
      },
      shell: async () => unsupported,
      takeScreenshot: async () => unsupported,
      latestScreenshot: async () => unsupported,
      readScreen: async () => unsupported,
      deviceDetails: async () => ({ device_info: { platform: "ios" } }),
      vaultCapability: async () => null,
      foregroundApp: async () => ({ bundleId: "com.zhiliaoapp.musically", name: "TikTok" }),
      channelShell: async () => unsupported,
      clipboard: async () => unsupported,
      stopRecording: async () => ({ ok: false, status: 501, reply: null }),
      startRecording: async () => ({ ok: false, status: 501, reply: null }),
      holdSavedFrames: async () => ({ ok: false, status: 501, reply: null }),
    };

    const fakeFetch: typeof fetch = Object.assign(
      async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    handle: null,
                    displayName: "Creator",
                    caption: "Looping clip",
                    likes: "1.2K",
                    comments: "42",
                    scenes: ["Progress bar advances and loops"],
                    onScreenText: [],
                    audioTitle: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      { preconnect: () => {} },
    );

    const t0 = Date.now();
    const result = await runLocalVideoScrape({
      spec: { url: "app://tiktok", formats: ["video"], maxSecondsPerVideo: 20 },
      mode: { kind: "turn" },
      driver,
      platform: "ios",
      sessionId: "loop-turn",
      artifactDir: sub,
      clip: { ffmpegPath },
      loop: { pollIntervalMs: 80 },
      env: { OPENAI_API_KEY: "test-key" },
      fetch: fakeFetch,
    });
    const wallMs = Date.now() - t0;

    expect(result.status).toBe("completed");
    if (result.status !== "completed") return;
    expect(wallMs).toBeLessThan(8000);
    expect(result.document.videos).toHaveLength(1);
    const watched = result.document.videos[0]!;
    expect(watched.displayName).toBe("Creator");
    expect(watched.endMs - watched.startMs).toBeGreaterThan(0);
    expect(watched.endMs - watched.startMs).toBeLessThan(10_000);
    expect(watched.frames?.length).toBeGreaterThan(0);
  });
});
