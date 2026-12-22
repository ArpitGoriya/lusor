import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { maybePrintStarNudge, STAR_NUDGE_MESSAGE } from "../src/star-nudge.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "lusor-star-nudge-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("maybePrintStarNudge", () => {
  test("prints once on first TTY local run and creates marker, then suppresses on second run", () => {
    const homeDir = makeTempDir();
    const chunks: string[] = [];

    const first = maybePrintStarNudge({
      stderrIsTTY: true,
      argv: ["run", "open settings"],
      env: {},
      homeDir,
      writeStderr: (chunk) => chunks.push(chunk),
    });

    expect(first).toBe(true);
    expect(chunks).toEqual([STAR_NUDGE_MESSAGE]);
    expect(existsSync(join(homeDir, ".lusor", "star-nudge-shown"))).toBe(true);

    const second = maybePrintStarNudge({
      stderrIsTTY: true,
      argv: ["run", "open settings"],
      env: {},
      homeDir,
      writeStderr: (chunk) => chunks.push(chunk),
    });

    expect(second).toBe(false);
    expect(chunks).toEqual([STAR_NUDGE_MESSAGE]);
  });

  test("suppresses when stderr is not a TTY", () => {
    const homeDir = makeTempDir();
    const chunks: string[] = [];

    const shown = maybePrintStarNudge({
      stderrIsTTY: false,
      argv: ["scrape", "app://settings"],
      env: {},
      homeDir,
      writeStderr: (chunk) => chunks.push(chunk),
    });

    expect(shown).toBe(false);
    expect(chunks).toEqual([]);
    expect(existsSync(join(homeDir, ".lusor", "star-nudge-shown"))).toBe(false);
  });

  test("suppresses when CI is truthy, but allows CI=0 and CI=false", () => {
    const blockedHome = makeTempDir();
    const blockedChunks: string[] = [];
    expect(
      maybePrintStarNudge({
        stderrIsTTY: true,
        argv: ["run", "test"],
        env: { CI: "true" },
        homeDir: blockedHome,
        writeStderr: (chunk) => blockedChunks.push(chunk),
      }),
    ).toBe(false);
    expect(blockedChunks).toEqual([]);

    for (const ciValue of ["0", "false", "FALSE"]) {
      const homeDir = makeTempDir();
      const chunks: string[] = [];
      const shown = maybePrintStarNudge({
        stderrIsTTY: true,
        argv: ["run", "test"],
        env: { CI: ciValue },
        homeDir,
        writeStderr: (chunk) => chunks.push(chunk),
      });
      expect(shown).toBe(true);
      expect(chunks).toEqual([STAR_NUDGE_MESSAGE]);
    }
  });

  test("suppresses when LUSOR_NO_STAR_NUDGE or DO_NOT_TRACK is enabled", () => {
    for (const env of [{ LUSOR_NO_STAR_NUDGE: "1" }, { DO_NOT_TRACK: "1" }]) {
      const homeDir = makeTempDir();
      const chunks: string[] = [];
      const shown = maybePrintStarNudge({
        stderrIsTTY: true,
        argv: ["crawl", "app://settings"],
        env,
        homeDir,
        writeStderr: (chunk) => chunks.push(chunk),
      });
      expect(shown).toBe(false);
      expect(chunks).toEqual([]);
      expect(existsSync(join(homeDir, ".lusor", "star-nudge-shown"))).toBe(false);
    }

    for (const env of [{ LUSOR_NO_STAR_NUDGE: "0" }, { LUSOR_NO_STAR_NUDGE: "false" }, { DO_NOT_TRACK: "0" }]) {
      const homeDir = makeTempDir();
      const chunks: string[] = [];
      const shown = maybePrintStarNudge({
        stderrIsTTY: true,
        argv: ["crawl", "app://settings"],
        env,
        homeDir,
        writeStderr: (chunk) => chunks.push(chunk),
      });
      expect(shown).toBe(true);
      expect(chunks).toEqual([STAR_NUDGE_MESSAGE]);
    }
  });

  test("suppresses when --json is present in argv", () => {
    const homeDir = makeTempDir();
    const chunks: string[] = [];

    const shown = maybePrintStarNudge({
      stderrIsTTY: true,
      argv: ["interact", "--direct", '{"type":"state"}', "--json"],
      env: {},
      homeDir,
      writeStderr: (chunk) => chunks.push(chunk),
    });

    expect(shown).toBe(false);
    expect(chunks).toEqual([]);
    expect(existsSync(join(homeDir, ".lusor", "star-nudge-shown"))).toBe(false);
  });

  test("uses LUSOR_STATE_DIR and XDG_STATE_HOME overrides with LUSOR_STATE_DIR taking precedence", () => {
    const homeDir = makeTempDir();
    const lusorStateDir = join(makeTempDir(), "custom-lusor-state");
    const xdgStateHome = join(makeTempDir(), "xdg-state");
    const chunks: string[] = [];

    const shownLusor = maybePrintStarNudge({
      stderrIsTTY: true,
      argv: ["run", "test"],
      env: { LUSOR_STATE_DIR: lusorStateDir, XDG_STATE_HOME: xdgStateHome },
      homeDir,
      writeStderr: (chunk) => chunks.push(chunk),
    });

    expect(shownLusor).toBe(true);
    expect(existsSync(join(lusorStateDir, "star-nudge-shown"))).toBe(true);
    expect(existsSync(join(xdgStateHome, "lusor", "star-nudge-shown"))).toBe(false);
    expect(existsSync(join(homeDir, ".lusor", "star-nudge-shown"))).toBe(false);

    const xdgChunks: string[] = [];
    const shownXdg = maybePrintStarNudge({
      stderrIsTTY: true,
      argv: ["run", "test"],
      env: { XDG_STATE_HOME: xdgStateHome },
      homeDir,
      writeStderr: (chunk) => xdgChunks.push(chunk),
    });

    expect(shownXdg).toBe(true);
    expect(xdgChunks).toEqual([STAR_NUDGE_MESSAGE]);
    expect(existsSync(join(xdgStateHome, "lusor", "star-nudge-shown"))).toBe(true);
    expect(existsSync(join(homeDir, ".lusor", "star-nudge-shown"))).toBe(false);
  });

  test("fails silently without printing or throwing when marker path is unwritable", () => {
    const dir = makeTempDir();
    const blockingFile = join(dir, "not-a-dir");
    writeFileSync(blockingFile, "block", "utf8");
    const chunks: string[] = [];

    const shown = maybePrintStarNudge({
      stderrIsTTY: true,
      argv: ["run", "test"],
      env: { LUSOR_STATE_DIR: blockingFile },
      homeDir: dir,
      writeStderr: (chunk) => chunks.push(chunk),
    });

    expect(shown).toBe(false);
    expect(chunks).toEqual([]);
  });
});
