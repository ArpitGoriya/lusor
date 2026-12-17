import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DeviceDriver } from "../src/device-driver.js";
import { LocalVideoClipCapture } from "../src/local-video-clip.js";
import { MEDIA_CONFIG_FLAG, MEDIA_KEY_FRAME_FLAG, MEDIA_PTS_MASK } from "../src/media-stream.js";

const dir = mkdtempSync(join(tmpdir(), "lusor-video-clip-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAABAAAAAQBPJcTWAAAAEElEQVR4nGP4y8AARAwQCgAfrgP19hgqWQAAAABJRU5ErkJggg==",
  "base64",
);

function minimalPlayableMp4(): Buffer {
  const ftyp = Buffer.from([0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]);
  const moov = Buffer.from([0, 0, 0, 16, 0x6d, 0x6f, 0x6f, 0x76, 0, 0, 0, 8, 0x6d, 0x76, 0x68, 0x64]);
  return Buffer.concat([ftyp, moov]);
}

function createFakeFfmpeg(root: string): { ffmpegPath: string; logPath: string } {
  const mp4Fixture = join(root, "fixture.mp4");
  const pngFixture = join(root, "fixture.png");
  const logPath = join(root, "ffmpeg.log");
  const ffmpegPath = join(root, "fake-ffmpeg.sh");
  writeFileSync(mp4Fixture, minimalPlayableMp4());
  writeFileSync(pngFixture, TINY_PNG);
  writeFileSync(logPath, "");
  writeFileSync(
    ffmpegPath,
    `#!/bin/sh
echo "$*" >> "${logPath}"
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
  return { ffmpegPath, logPath };
}

function createFakeAdb(root: string): { adbPath: string; killLog: string } {
  const mp4Fixture = join(root, "adb-fixture.mp4");
  const killLog = join(root, "adb-kill.log");
  const adbPath = join(root, "fake-adb.sh");
  const remoteDir = join(root, "remote");
  writeFileSync(mp4Fixture, minimalPlayableMp4());
  writeFileSync(killLog, "");
  writeFileSync(
    adbPath,
    `#!/bin/sh
# Strip -s <serial>
if [ "$1" = "-s" ]; then shift 2; fi
cmd="$1"; shift
case "$cmd" in
  shell)
    if [ "$1" = "sh" ] && [ "$2" = "-c" ]; then
      remote="$5"
      mkdir -p "${remoteDir}"
      local_file="${remoteDir}/$(basename "$remote")"
      trap 'cp "${mp4Fixture}" "$local_file"; exit 0' INT
      echo $$
      # Sleep in short ticks so SIGINT is handled promptly.
      i=0
      while [ $i -lt 200 ]; do
        sleep 0.05
        i=$((i + 1))
      done
      cp "${mp4Fixture}" "$local_file"
      exit 0
    elif [ "$1" = "kill" ] && [ "$2" = "-INT" ]; then
      echo "$3" >> "${killLog}"
      kill -INT "$3" 2>/dev/null || true
      exit 0
    elif [ "$1" = "rm" ]; then
      remote="$3"
      rm -f "${remoteDir}/$(basename "$remote")"
      exit 0
    fi
    ;;
  exec-out)
    if [ "$1" = "cat" ]; then
      cat "${remoteDir}/$(basename "$2")"
      exit $?
    fi
    ;;
esac
exit 1
`,
    { mode: 0o755 },
  );
  return { adbPath, killLog };
}

function encodeMediaPacket(ptsUs: bigint, flags: bigint, payload: Buffer): Buffer {
  const header = Buffer.alloc(12);
  header.writeBigUInt64BE((ptsUs & MEDIA_PTS_MASK) | flags, 0);
  header.writeUInt32BE(payload.length, 8);
  return Buffer.concat([header, payload]);
}

describe("LocalVideoClipCapture early stop via stopSignal", () => {
  test("frame_capture ends early and gracefully on stopSignal and reports actual duration", async () => {
    const sub = mkdtempSync(join(dir, "frame-"));
    const { ffmpegPath, logPath } = createFakeFfmpeg(sub);
    let tick = 10_000;
    const driver: Pick<DeviceDriver, "streamFrame"> = {
      streamFrame: async () => {
        tick += 500;
        return { answered: true, reply: { data: TINY_PNG, mimeType: "image/png", takenAtMs: tick } };
      },
    };
    const capture = new LocalVideoClipCapture({
      platform: "ios",
      sessionId: "early-frame",
      artifactDir: sub,
      driver,
      ffmpegPath,
      framesPerClip: 4,
    });
    const stopController = new AbortController();
    const timer = setTimeout(() => stopController.abort(), 350);
    const started = Date.now();
    try {
      const clip = await capture.capture(15, new AbortController().signal, { stopSignal: stopController.signal });
      const wallMs = Date.now() - started;
      expect(clip.method).toBe("frame_capture");
      expect(wallMs).toBeLessThan(3000);
      expect(clip.seconds).toBeGreaterThan(0);
      expect(clip.seconds).toBeLessThan(4);
      expect(clip.frames.length).toBeGreaterThan(0);
      for (const frame of clip.frames) {
        expect(frame.timestampSeconds).toBeLessThanOrEqual(clip.seconds + 0.1);
      }
      const ffmpegCalls = readFileSync(logPath, "utf8");
      expect(ffmpegCalls).toContain("-f mp4");
    } finally {
      clearTimeout(timer);
      await capture.close();
    }
  });

  test("frame_capture still throws cancellation when main signal aborts", async () => {
    const sub = mkdtempSync(join(dir, "cancel-"));
    const { ffmpegPath } = createFakeFfmpeg(sub);
    const driver: Pick<DeviceDriver, "streamFrame"> = {
      streamFrame: async () => ({ answered: true, reply: { data: TINY_PNG, mimeType: "image/png", takenAtMs: Date.now() } }),
    };
    const capture = new LocalVideoClipCapture({
      platform: "ios",
      sessionId: "cancel-frame",
      artifactDir: sub,
      driver,
      ffmpegPath,
    });
    const cancel = new AbortController();
    setTimeout(() => cancel.abort(), 120);
    await expect(capture.capture(15, cancel.signal)).rejects.toThrow(/cancelled/i);
    await capture.close();
  });

  test("adb_screenrecord stops cleanly on stopSignal via SIGINT and pulls playable MP4", async () => {
    const sub = mkdtempSync(join(dir, "adb-"));
    const { ffmpegPath } = createFakeFfmpeg(sub);
    const { adbPath, killLog } = createFakeAdb(sub);
    const driver: Pick<DeviceDriver, "streamFrame"> = {
      streamFrame: async () => ({ answered: false, status: 501, body: "unused" }),
    };
    const capture = new LocalVideoClipCapture({
      platform: "android",
      serial: "emulator-5554",
      sessionId: "early-adb",
      artifactDir: sub,
      driver,
      adbPath,
      ffmpegPath,
      framesPerClip: 3,
    });
    const stopController = new AbortController();
    const timer = setTimeout(() => stopController.abort(), 250);
    const started = Date.now();
    try {
      const clip = await capture.capture(20, new AbortController().signal, { stopSignal: stopController.signal });
      const wallMs = Date.now() - started;
      expect(clip.method).toBe("adb_screenrecord");
      expect(wallMs).toBeLessThan(4000);
      expect(clip.seconds).toBeGreaterThan(0);
      expect(clip.seconds).toBeLessThan(5);
      expect(clip.mp4.length).toBeGreaterThan(0);
      expect(clip.frames.length).toBeGreaterThan(0);
      expect(readFileSync(killLog, "utf8").trim()).toMatch(/^\d+$/);
    } finally {
      clearTimeout(timer);
      await capture.close();
    }
  });

  test("ios_broadcast ends early on stopSignal with actual PTS duration", async () => {
    const sub = mkdtempSync(join(dir, "ios-"));
    const { ffmpegPath } = createFakeFfmpeg(sub);
    const spsPps = Buffer.from([0, 0, 0, 1, 0x67, 0x42, 0x00, 0x1e, 0, 0, 0, 1, 0x68, 0xce, 0x3c, 0x80]);
    const idr = Buffer.from([0, 0, 0, 1, 0x65, 0x88, 0x84, 0x00, 0x11, 0x22]);
    const pFrame = Buffer.from([0, 0, 0, 1, 0x41, 0x9a, 0x22, 0x11]);

    const timers: Array<ReturnType<typeof setInterval>> = [];
    const server = createServer((socket) => {
      let pts = 0n;
      socket.write(encodeMediaPacket(0n, MEDIA_CONFIG_FLAG, spsPps));
      socket.write(encodeMediaPacket(pts, MEDIA_KEY_FRAME_FLAG, idr));
      const iv = setInterval(() => {
        if (socket.destroyed) {
          clearInterval(iv);
          return;
        }
        pts += 500_000n;
        socket.write(encodeMediaPacket(pts, 0n, pFrame));
      }, 40);
      timers.push(iv);
      socket.on("close", () => clearInterval(iv));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("unexpected server address");

    const wdaFetch: typeof fetch = Object.assign(
      async (input: string | URL | Request) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes("/wda/broadcast/status")) {
          return new Response(JSON.stringify({ value: { state: "running" } }), { status: 200 });
        }
        return new Response(JSON.stringify({ value: {} }), { status: 200 });
      },
      { preconnect: () => {} },
    );

    const driver: Pick<DeviceDriver, "streamFrame"> = {
      streamFrame: async () => ({ answered: false, status: 501, body: "unused" }),
    };

    const capture = new LocalVideoClipCapture({
      platform: "ios",
      sessionId: "early-ios",
      artifactDir: sub,
      driver,
      wdaUrl: "http://127.0.0.1:8100",
      wdaVideoPort: address.port,
      audio: false,
      wdaFetch,
      ffmpegPath,
      framesPerClip: 4,
    });
    const stopController = new AbortController();
    const stopTimer = setTimeout(() => stopController.abort(), 220);
    const started = Date.now();
    try {
      const clip = await capture.capture(15, new AbortController().signal, { stopSignal: stopController.signal });
      const wallMs = Date.now() - started;
      expect(clip.method).toBe("ios_broadcast");
      expect(wallMs).toBeLessThan(3000);
      expect(clip.seconds).toBeGreaterThan(0);
      expect(clip.seconds).toBeLessThan(6);
      expect(clip.frames.length).toBeGreaterThan(0);
    } finally {
      clearTimeout(stopTimer);
      for (const iv of timers) clearInterval(iv);
      await capture.close();
      server.close();
    }
  });
});
