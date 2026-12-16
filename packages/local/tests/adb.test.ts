import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readClipboard, writeClipboard } from "../src/clipboard.js";
import type { ClipboardOutcome, OpenIntentOutcome, OpenIntentRequest } from "../src/device-driver.js";
import { AdbDriver } from "../src/drivers/adb.js";
import { parseUiautomatorXml, uiautomatorRotation } from "../src/drivers/uiautomator.js";

const dir = mkdtempSync(join(tmpdir(), "lusor-adb-"));
const fakeAdb = join(dir, "adb");
const log = `${fakeAdb}.log`;
writeFileSync(fakeAdb, `#!/bin/sh\nfor a in "$@"; do printf '%s\\n' "$a" >> "$0.log"; done\necho -- >> "$0.log"\n`);
chmodSync(fakeAdb, 0o755);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const driver = new AdbDriver("emulator-5554", dir, fakeAdb);
const send = (verb: string, params: Record<string, unknown>) => driver.dispatch({ verb, params });
const calls = (): string[][] =>
  existsSync(log) ? readFileSync(log, "utf8").split("--\n").filter(Boolean).map((c) => c.trimEnd().split("\n")) : [];

beforeEach(() => rmSync(log, { force: true }));

describe("AdbDriver input", () => {
  test("refuses NUL bytes before running adb", async () => {
    const out = await send("type", { text: "pass\0word", clear: true, target: { bounds: { left: 0, top: 0, right: 10, bottom: 10 } } });
    expect(out).toMatchObject({ answered: true, reply: { ok: false, error: "type: text may not contain NUL bytes" } });
    expect(calls()).toEqual([]);
  });

  test("passes shell metacharacters as one escaped argument", async () => {
    const out = await send("type", { text: "a;b $(reboot)" });
    expect(out).toMatchObject({ answered: true, reply: { ok: true } });
    expect(calls()).toEqual([["-s", "emulator-5554", "shell", "input", "text", "a\\;b%s\\$\\(reboot\\)"]]);
  });

  test("keeps a literal %s apart from a typed space", async () => {
    await send("type", { text: "50%s" });
    expect(calls().map((c) => c.at(-1))).toEqual(["50\\%", "s"]);
  });

  test("sends a tap as fixed arguments", async () => {
    await send("tap", { x: 540.4, y: 1200 });
    expect(calls()).toEqual([["-s", "emulator-5554", "shell", "input", "tap", "540", "1200"]]);
  });

  test("refuses a package or activity name that is not one", async () => {
    expect(await send("start_app", { package: "com.app;reboot" })).toMatchObject({ reply: { ok: false, error: "start_app: 'com.app;reboot' is not a package id" } });
    expect(await send("start_app", { package: "com.example.app", activity: "Main';reboot" })).toMatchObject({ reply: { ok: false } });
    expect(await send("stop_app", { package: "$(reboot)" })).toMatchObject({ reply: { ok: false } });
    expect(calls()).toEqual([]);
  });

  test("answers 501 for a verb it does not know", async () => {
    expect(await send("shell", { command: "reboot" })).toMatchObject({ answered: false, status: 501 });
    expect(calls()).toEqual([]);
  });

  test("delegates dispatch('open_intent') through subclass openIntent override after validating params", async () => {
    const seen: OpenIntentRequest[] = [];
    class CustomAdbDriver extends AdbDriver {
      override async openIntent(request: OpenIntentRequest): Promise<OpenIntentOutcome> {
        seen.push(request);
        return { answered: true, reply: { ok: true, activity: "com.example.app/.DeepLinkActivity" } };
      }
    }

    const custom = new CustomAdbDriver("emulator-5554", dir, fakeAdb);
    const ok = await custom.dispatch({
      verb: "open_intent",
      params: { url: "https://example.com/item", package: "com.example.app" },
    });
    expect(ok).toEqual({
      answered: true,
      reply: { ok: true, verb: "open_intent", exit_code: 0, error: null, activity: "com.example.app/.DeepLinkActivity" },
    });
    expect(seen).toEqual([{ url: "https://example.com/item", app: "com.example.app" }]);

    const bad = await custom.dispatch({ verb: "open_intent", params: {} });
    expect(bad).toMatchObject({ answered: true, reply: { ok: false, error: expect.stringContaining("open_intent:") } });
    expect(seen).toHaveLength(1);
    expect(calls()).toEqual([]);
  });
});

describe("AdbDriver capture", () => {
  test("dumps a fallback tree to a fresh file on the phone and removes it", async () => {
    const oneLineAdb = join(dir, "adb-one-line");
    writeFileSync(oneLineAdb, `#!/bin/sh\necho "$*" >> "$0.log"\n`, { mode: 0o755 });
    const dumping = new AdbDriver("emulator-5554", dir, oneLineAdb);
    await dumping.capture({ captureType: "state" });
    await dumping.capture({ captureType: "state" });

    const lines = readFileSync(`${oneLineAdb}.log`, "utf8").trimEnd().split("\n");
    const paths = lines.flatMap((line) => /^-s emulator-5554 shell uiautomator dump (\S+)$/.exec(line)?.[1] ?? []);
    expect(paths).toHaveLength(2);
    expect(paths[0]).not.toBe(paths[1]);
    for (const path of paths) {
      expect(path).toMatch(/^\/data\/local\/tmp\/lusor-ui-[0-9a-f-]{36}\.xml$/);
      const read = lines.indexOf(`-s emulator-5554 exec-out cat ${path}`);
      expect(read).toBeGreaterThan(-1);
      expect(lines.indexOf(`-s emulator-5554 shell rm -f ${path}`)).toBeGreaterThan(read);
    }
  });
});

describe("clipboard", () => {
  test("reads and writes through shell-quoted cmd clipboard over adb", async () => {
    expect(await readClipboard({ driver, platform: "android" })).toEqual({ ok: true, text: "" });
    expect(await writeClipboard({ driver, platform: "android", text: "hi" })).toEqual({ ok: true });
    expect(calls()).toEqual([
      ["-s", "emulator-5554", "shell", "'cmd'", "'clipboard'", "'get-text'"],
      ["-s", "emulator-5554", "shell", "'cmd'", "'clipboard'", "'set-text'", "'hi'"],
    ]);
  });

  test("reads and writes through a driver that answers", async () => {
    const answering = { clipboard: async (): Promise<ClipboardOutcome> => ({ answered: true, reply: { text: "hello", ok: true } }) };
    expect(await readClipboard({ driver: answering, platform: "android" })).toEqual({ ok: true, text: "hello" });
    expect(await writeClipboard({ driver: answering, platform: "android", text: "hello" })).toEqual({ ok: true });
  });
});

const XML = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="1">`
  + `<node class="android.widget.FrameLayout" resource-id="" text="" scrollable="true" enabled="true" bounds="[0,0][1080,2400]">`
  + `<node class="android.widget.TextView" resource-id="android:id/title" text="Network &amp; internet" clickable="true" enabled="true" bounds="[0,200][1080,400]" />`
  + `<node class="android.widget.TextView" text="Below the screen" bounds="[0,2400][1080,2600]" />`
  + `<node class="android.widget.Button" content-desc="Say &quot;hi&quot;" bounds="[0,2300][1080,2500]" />`
  + `</node></hierarchy>`;

describe("parseUiautomatorXml", () => {
  test("reads visible nodes with their depth, words and flags", () => {
    const nodes = parseUiautomatorXml(XML, { width: 1080, height: 2400 });
    expect(nodes.map((n) => [n.stable_id, n.class_name, n.depth, n.visibility_pct])).toEqual([
      ["node_001", "android.widget.FrameLayout", 0, 100],
      ["node_002", "android.widget.TextView", 1, 100],
      ["node_003", "android.widget.Button", 1, 50],
    ]);
    expect(nodes[0]).toMatchObject({ resource_id: null, text: null, flags: { scrollable: true, clickable: false } });
    expect(nodes[1]).toMatchObject({ resource_id: "android:id/title", text: "Network & internet", flags: { clickable: true, enabled: true } });
    expect(nodes[2]).toMatchObject({ content_desc: 'Say "hi"', bounds: { left: 0, top: 2300, right: 1080, bottom: 2500 } });
  });

  test("keeps the words of a password field out of the tree", () => {
    const xml = `<hierarchy rotation="0"><node class="android.widget.EditText" resource-id="com.example:id/password" text="hunter2" `
      + `content-desc="hunter2" password="true" focusable="true" bounds="[0,0][1080,200]" /></hierarchy>`;
    const [field] = parseUiautomatorXml(xml, { width: 1080, height: 2400 });
    expect(field).toMatchObject({ resource_id: "com.example:id/password", text: null, content_desc: null, flags: { focusable: true, password: true } });
    expect(JSON.stringify(field)).not.toContain("hunter2");
    expect(parseUiautomatorXml(XML, { width: 1080, height: 2400 }).map((n) => n.flags.password)).toEqual([undefined, undefined, undefined]);
  });

  test("reads the rotation", () => {
    expect(uiautomatorRotation(XML)).toBe(1);
    expect(uiautomatorRotation("<hierarchy>")).toBe(0);
  });
});
