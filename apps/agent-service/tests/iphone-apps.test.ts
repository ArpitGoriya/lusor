import { describe, expect, test } from "bun:test";
import { parseIphoneApps } from "../src/extensions/iphone-apps.js";

describe("parseIphoneApps", () => {
  test("an unsupported reply means the list is unavailable", () => {
    expect(parseIphoneApps({ answered: false, status: 404, error: "HTTP 404: not found", unsupported: true })).toEqual({ ok: false, unavailable: true });
    expect(parseIphoneApps({ answered: true, reply: { ok: false, exit_code: 501 }, unsupported: true })).toEqual({ ok: false, unavailable: true });
  });

  test("other failures carry their reason", () => {
    expect(parseIphoneApps({ answered: false, status: 500, error: "HTTP 500: boom" })).toEqual({ ok: false, reason: "HTTP 500: boom" });
    expect(parseIphoneApps({ answered: true, reply: { ok: false, exit_code: 404, error: "timed out" } })).toEqual({ ok: false, reason: "timed out" });
    expect(parseIphoneApps({ answered: true, reply: { ok: false } })).toEqual({ ok: false, reason: "the phone refused the read" });
  });

  test("a listed reply returns the apps sorted by name", () => {
    const reply = { ok: true, capture: { apps: [{ bundle_id: "com.b.zed", name: "Zed" }, { bundle_id: "com.a.alpha", name: "Alpha" }, { bundle_id: "" }] } };
    expect(parseIphoneApps({ answered: true, reply })).toEqual({
      ok: true,
      apps: [{ bundleId: "com.a.alpha", name: "Alpha" }, { bundleId: "com.b.zed", name: "Zed" }],
      truncated: false,
    });
  });
});
