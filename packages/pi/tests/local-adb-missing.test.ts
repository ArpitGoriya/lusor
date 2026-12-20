import { describe, expect, test } from "bun:test";
import { formatLocalRefusal } from "../src/local.ts";

describe("formatLocalRefusal", () => {
  test("explains missing adb on one line with error code, Platform-Tools/PATH steps, and iPhone wda_url alternative", () => {
    const formatted = formatLocalRefusal("device_route_unavailable: adb devices -l could not run: spawn adb ENOENT");
    expect(formatted).toStartWith("device_route_unavailable:");
    expect(formatted).toContain("Android SDK Platform-Tools");
    expect(formatted).toContain("add adb to PATH");
    expect(formatted).toContain("adb devices -l");
    expect(formatted).toContain("WebDriverAgent");
    expect(formatted).toContain("wda_url");
    expect(formatted).not.toContain("npm install -g lusor-ai");
    expect(formatted).not.toContain("\n");
    expect(formatLocalRefusal("device_route_unavailable: adb devices could not run: spawn adb ENOENT")).toBe(formatted);
    expect(formatLocalRefusal("device_route_unavailable: adb devices -l could not run: spawn adb.exe ENOENT")).toBe(formatted);
  });

  test("preserves unrelated local refusals verbatim", () => {
    for (const raw of [
      "device_route_unavailable: adb devices -l could not run: spawn adb EACCES",
      "device_route_unavailable: adb devices -l could not run: * daemon not running",
      "device_route_unavailable: no WebDriverAgent runner answers at http://127.0.0.1:8100 (--wda-url)",
      "device_route_unavailable: no Android phone is attached and authorized over adb",
      "bad_request: adb devices -l could not run: spawn adb ENOENT",
    ]) {
      expect(formatLocalRefusal(raw)).toBe(raw);
    }
  });
});
