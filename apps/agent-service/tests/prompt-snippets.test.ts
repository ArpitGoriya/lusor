import { describe, expect, test } from "bun:test";
import { createInteractEngine } from "@lusor/local/interact-engine";
import { createDeviceRuns, type DeviceElement, type DeviceHooks } from "../src/extensions/device-tools.js";
import { SCREENSHOT_RULE, TOOL_SNIPPETS } from "../src/extensions/mobile-use/prompt.js";
import { proseStopMessage } from "../src/extensions/mobile-use/recovery.js";
import { createTyping } from "../src/extensions/mobile-use/typing.js";
import type { MobileSession } from "../src/extensions/mobile-use/session.js";
import { judgeValue, readSaveValue } from "../src/save-secret.js";
import { SCREENSHOT_EXPOSURE_ERROR } from "../src/screen-guard.js";

function makeMinimalHooks(overrides: Partial<DeviceHooks> = {}): DeviceHooks {
  const size = { width: 393, height: 852 };
  return {
    platform: "android",
    sessionId: "s",
    readMode: "tree",
    egress: { project: (value) => value },
    size: () => size,
    shot: async () => ({ error: "no screenshot" }),
    ask: async () => ({}),
    readTree: async () => ({ els: [], text: "{}" }),
    engine: createInteractEngine<DeviceElement>({
      platform: "android",
      readMode: "tree",
      size: () => size,
      readScreen: async () => {
        throw new Error("unexpected engine read");
      },
      dispatch: async () => ({ ok: true }),
    }),
    openUrl: async () => ({ ok: false, text: "", details: {} }),
    backButton: () => null,
    progress: async () => {},
    mayContinue: () => true,
    foregroundApp: () => "com.android.settings",
    foregroundNow: async () => "com.android.settings",
    currentTree: () => "",
    ...overrides,
  };
}

describe("mobile-use prompt snippets and device tool descriptions", () => {
  test("SCREENSHOT_RULE references device_snapshot instead of get_ui_state", () => {
    expect(SCREENSHOT_RULE).toContain("device_snapshot");
    expect(SCREENSHOT_RULE).not.toContain("get_ui_state");
  });

  test("TOOL_SNIPPETS.codemode documents all locator helper methods and ref helpers", () => {
    for (const method of [
      "page.tap({ref})",
      "page.longTap({ref})",
      "page.fill({ref}, value)",
      "page.getByRef(ref)",
      "StaleRefError",
      "first()",
      "nth(i)",
      "tap()",
      "click()",
      "longTap()",
      "fill(value)",
      "press(key)",
      "textContent()",
      "isVisible()",
      "count()",
      "waitFor()",
      "scrollIntoViewIfNeeded()",
    ]) {
      expect(TOOL_SNIPPETS.codemode).toContain(method);
    }
  });

  test("snapshot, check_image, and device tool descriptions document { ref } and StaleRefError", () => {
    expect(TOOL_SNIPPETS.device_snapshot).toContain("{seq,");
    expect(TOOL_SNIPPETS.device_snapshot).toContain("{ref:");
    expect(TOOL_SNIPPETS.device_snapshot_screen).toContain("seq");
    expect(TOOL_SNIPPETS.device_snapshot_screen).toContain("{ref:");
    expect(TOOL_SNIPPETS.check_image).toContain('{ref: "e2"}');

    const runs = createDeviceRuns(makeMinimalHooks());
    const tapTool = runs.tools.find((t) => t.name === "device_tap");
    const fillTool = runs.tools.find((t) => t.name === "device_fill");
    expect(tapTool?.description).toContain("{ref:");
    expect(tapTool?.description).toContain("StaleRefError");
    expect(fillTool?.description).toContain("{ref:");
  });

  test("device_scroll description reflects ~70-80% page scroll instead of half a screen", () => {
    const runs = createDeviceRuns(makeMinimalHooks());
    const scrollTool = runs.tools.find((t) => t.name === "device_scroll");
    expect(scrollTool).toBeDefined();
    expect(scrollTool?.description).toContain("70-80%");
    expect(scrollTool?.description.toLowerCase()).not.toContain("half a screen");
  });

  test("TOOL_SNIPPETS.codemode directs page.* usage without mixing tools.device_*", () => {
    expect(TOOL_SNIPPETS.codemode).toContain("Drive the phone through `page.*` inside codemode; do not mix `page.*` and `tools.device_*`.");
    expect(TOOL_SNIPPETS.codemode).not.toContain("`await tools.device_*({...})` works the same.");
    expect(TOOL_SNIPPETS.codemode).toContain("`await tools.kill({app})`");
    expect(TOOL_SNIPPETS.codemode).toContain("`await tools.key({keyCode})`");
  });

  test("device_fill and BYOK device_tap lead with snapshot ref and guard point {x, y}", () => {
    const pointGuard = "A point {x, y} is only for a spot no element covers.";
    const runs = createDeviceRuns(makeMinimalHooks());
    const fillTool = runs.tools.find((t) => t.name === "device_fill");
    expect(fillTool?.description).toContain('snapshot {ref: "e4"} or declarative selector ({text}, {desc}, {res}, {describe})');
    expect(fillTool?.description).toContain(pointGuard);

    const byokRuns = createDeviceRuns(makeMinimalHooks({ readMode: "hybrid", requireChecker: false }));
    const byokTap = byokRuns.tools.find((t) => t.name === "device_tap");
    expect(byokTap?.description).toContain('snapshot {ref: "e4"}');
    expect(byokTap?.description).toContain("{text}, {desc} or {res}");
    expect(byokTap?.description).toContain(pointGuard);
    expect(byokTap?.description.indexOf("{text}, {desc} or {res}")).toBeLessThan(byokTap!.description.indexOf(pointGuard));
  });

  test("typing, save_secret, screen-guard, and recovery messages reference device_snapshot and snapshot refs", () => {
    const typing = createTyping({
      egress: { scrub: (s: string) => s },
      pi: { on: () => {} },
      lastInteractiveElements: [],
    } as unknown as MobileSession);

    const emptyErr = typing.indexedElementOrError(1);
    expect("error" in emptyErr && emptyErr.error).toContain("device_snapshot");
    expect("error" in emptyErr && emptyErr.error).toContain("snapshot ref");
    expect("error" in emptyErr && emptyErr.error).not.toContain("get_ui_state");

    const messages = [
      typing.typeMismatchMessage({ actual: "old", moved: false, uncleared: true }),
      typing.typeMismatchMessage({ actual: "old", moved: false, gone: true }),
      typing.typeMismatchMessage({ actual: "old", moved: false, untargeted: true }),
      typing.typeMismatchMessage({ actual: "old", moved: true }),
      typing.typeMismatchMessage({ actual: "old", moved: false }),
    ];
    for (const msg of messages) {
      expect(msg).toContain("device_snapshot");
      expect(msg).not.toContain("get_ui_state");
      expect(msg).not.toContain("by its index");
    }
    expect(messages[2]).toContain("fill the field by its ref");

    const screenChanged = readSaveValue(
      { stable_id: "a", class_name: "EditText", resource_id: "id", bounds: { left: 0, top: 0, right: 10, bottom: 10 } },
      [],
    );
    expect(screenChanged.ok).toBe(false);
    if (!screenChanged.ok) {
      expect(screenChanged.message).toContain("device_snapshot");
      expect(screenChanged.message).not.toContain("get_ui_state");
      expect(screenChanged.message).not.toContain("[N]");
    }

    const masked = judgeValue("••••••");
    expect(masked.ok).toBe(false);
    if (!masked.ok) {
      expect(masked.message).toContain("device_snapshot");
      expect(masked.message).not.toContain("get_ui_state");
    }

    expect(SCREENSHOT_EXPOSURE_ERROR).toContain("device_snapshot");
    expect(SCREENSHOT_EXPOSURE_ERROR).not.toContain("get_ui_state");

    const stopMsg = proseStopMessage("Check settings", null);
    expect(stopMsg).toContain("device_snapshot");
    expect(stopMsg).not.toContain("get_ui_state");
  });
});
