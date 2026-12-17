import { describe, expect, test } from "bun:test";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { createInteractEngine, type InteractDispatchRequest } from "@lusor/local/interact-engine";
import { BLANK_PAGE, CHROME_URL_BAR, chromePageLoad, type WebPageElement } from "../src/chrome-webview.js";
import { createDeviceRuns, type DeviceElement, type DeviceHooks, type DeviceRead } from "../src/extensions/device-tools.js";
import type { ScrapeElement } from "../src/scrape.js";
import {
  createChromeWebViewRecovery, createPictureChromePage, isScreenNavBackText, registerScreenReaderProvider, screenNavBack, type ScreenReaderProvider,
} from "../src/screen-reader.js";

const size = { width: 393, height: 852 };
const back: ScrapeElement = { label: "", desc: "Back", ident: "BackButton", value: "", type: "back", frame: [8, 54, 44, 44], src: "screen" };
const chevron: ScrapeElement = { label: "<", desc: "", value: "", type: "text", frame: [8, 60, 12, 20], src: "screen" };

const page = (bar: string, ...rest: Partial<WebPageElement>[]): WebPageElement[] =>
  [{ ident: CHROME_URL_BAR, label: bar, desc: "" }, ...rest.map((e) => ({ ident: "", label: "", desc: "", ...e }))];

async function load(after: WebPageElement[]) {
  let sent = "";
  let now = 0;
  return chromePageLoad("https://example.com/", 3_000, {
    read: async () => (sent === BLANK_PAGE ? page(BLANK_PAGE) : after),
    send: async (address) => { sent = address; return { ok: true }; },
    now: () => now,
    sleep: async (ms) => { now += ms; },
  });
}

describe("with no screen reader provider", () => {
  test("picture targeting answers nothing", () => {
    expect(screenNavBack([back], size, 110)).toBeNull();
    expect(isScreenNavBackText(chevron, size)).toBe(false);
    expect(createPictureChromePage()).toBeNull();
    expect(createChromeWebViewRecovery({} as Parameters<typeof createChromeWebViewRecovery>[0])).toBeNull();
  });

  test("a tree page load reads the address bar", async () => {
    expect(await load(page("example.com", { label: "Example Domain" }))).toEqual({ loaded: true, shown: "example.com", bar: "example.com" });
  });

  test("a tree page load reads Chrome's offline and error pages", async () => {
    expect((await load(page("example.com", { label: "No internet" }, { ident: "cancel-save-page-button", label: "Cancel" }))).failed)
      .toBe("page_load_failed: ERR_INTERNET_DISCONNECTED (https://example.com/)");
    expect((await load(page("example.com", { label: "ERR_NAME_NOT_RESOLVED" }, { ident: "reload-button", label: "Reload" }))).failed)
      .toBe("page_load_failed: ERR_NAME_NOT_RESOLVED (https://example.com/)");
    expect((await load(page("example.com", { label: "ERR_NAME_NOT_RESOLVED" }))).failed).toBeUndefined();
  });
});

describe("a tree device run", () => {
  test("goes to a screen without calling the screen reader provider", async () => {
    const trap = new Proxy({}, { get: (_, key) => () => { throw new Error(`provider called: ${String(key)}`); } }) as ScreenReaderProvider;
    registerScreenReaderProvider(trap);
    try {
      const el = (label: string, y: number): DeviceElement => ({ index: null, label, desc: "", ident: "", cls: "TextView", frame: [0, y, 393, 44] });
      const screens: DeviceRead[] = [
        { els: [el("General", 200)], text: JSON.stringify({ title: "Settings" }) },
        { els: [el("About", 200)], text: JSON.stringify({ title: "General" }) },
      ];
      let shown = 0;
      const taps: InteractDispatchRequest[] = [];
      const hooks: DeviceHooks = {
        platform: "android", sessionId: "s", readMode: "tree", egress: { project: (value) => value }, size: () => size,
        shot: async () => ({ error: "no screenshot" }), ask: async () => ({}),
        readTree: async () => screens[shown],
        engine: createInteractEngine<DeviceElement>({
          platform: "android", readMode: "tree", size: () => size,
          readScreen: async () => { throw new Error("unexpected engine read"); },
          dispatch: async (request) => {
            taps.push(request);
            shown = 1;
            return { ok: true };
          },
        }),
        openUrl: async () => ({ ok: false, text: "", details: {} }),
        backButton: () => null, progress: async () => {}, mayContinue: () => true, foregroundApp: () => "com.android.settings",
        foregroundNow: async () => "com.android.settings", currentTree: () => "",
      };
      const runs = createDeviceRuns(hooks);
      const ctx = {} as ExtensionToolContext;
      await runs.execute("call-1", undefined, undefined, ctx, (sig, run) => run.goto({ route: ["General"] }, sig, ctx));
      expect(taps).toHaveLength(1);
      expect(taps).toMatchObject([{ verb: "tap", params: { x: 197, y: 222 }, capture: false }]);
      expect(shown).toBe(1);
    } finally {
      registerScreenReaderProvider(null);
    }
  });
});
