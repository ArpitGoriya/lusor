import { afterEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { formatCliLaunchError, resolveCliCommand, runLusor } from "../src/local.ts";
import { parseLocalPhones, registerPhones } from "../src/phones.ts";

const ORIGINAL_ENV = { ...process.env };
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "lusor-pi-discovery-"));
  tempDirs.push(dir);
  return dir;
}

function makeFakeCli(dir: string, name: string, scriptBody: string, mode = 0o755): string {
  const filePath = join(dir, name);
  writeFileSync(filePath, `#!/usr/bin/env bun\n${scriptBody}\n`);
  chmodSync(filePath, mode);
  return filePath;
}

function getDevicesTool(): ToolDefinition {
  const tools = new Map<string, ToolDefinition>();
  const fakePi = {
    registerTool(definition: ToolDefinition) {
      tools.set(definition.name, definition);
    },
  };
  registerPhones(fakePi as unknown as ExtensionAPI);
  const tool = tools.get("lusor_devices");
  if (!tool) throw new Error("lusor_devices tool was not registered");
  return tool;
}

function textOf(result: Awaited<ReturnType<ToolDefinition["execute"]>>): string {
  const part = result.content.find((entry) => entry.type === "text");
  return part && "text" in part ? part.text : "";
}

function resetEnv(): void {
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete process.env[key];
  }
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(() => {
  resetEnv();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("parseLocalPhones and malformed local responses", () => {
  test("accepts an empty array and valid Android and iOS device entries", () => {
    expect(parseLocalPhones([])).toEqual([]);
    const parsed = parseLocalPhones([
      { serial: "emulator-5554", state: "device", model: "Pixel_8", product: "sdk_gphone64_arm64", device: "emu64a" },
      { serial: "http://127.0.0.1:8100", state: "device", platform: "ios", wdaUrl: "http://127.0.0.1:8100", model: "iPhone", iosVersion: "18.1" },
    ]);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.serial).toBe("emulator-5554");
    expect(parsed[1]?.platform).toBe("ios");
  });

  test("rejects non-array top-level values with a clear format error", () => {
    for (const bad of [{}, null, "ok", { devices: [] }, 42, true]) {
      expect(() => parseLocalPhones(bad)).toThrow(/invalid response format: expected a JSON array of devices/i);
    }
  });

  test("rejects malformed array entries missing non-empty string serial or state", () => {
    for (const bad of [[{}], [{ serial: 123, state: "device" }], [{ serial: "", state: "device" }], [{ serial: "emu", state: "   " }]]) {
      expect(() => parseLocalPhones(bad)).toThrow(/invalid device list/i);
    }
  });

  test("lusor_devices fails on non-array local CLI output and succeeds on []", async () => {
    const dir = makeTempDir();
    const tool = getDevicesTool();
    delete process.env.LUSOR_API_KEY;

    for (const payload of ["{}", "null", '"ok"', '{"devices":[]}']) {
      process.env.LUSOR_CLI_BIN = makeFakeCli(dir, `bad-${Math.random().toString(36).slice(2)}`, `console.log(${JSON.stringify(payload)});`);
      await expect(tool.execute("call-bad", { mode: "local" }, undefined, undefined, {} as never)).rejects.toThrow(
        /invalid response format: expected a JSON array of devices/i,
      );
    }

    process.env.LUSOR_CLI_BIN = makeFakeCli(dir, "empty-ok", "console.log('[]');");
    const emptyRes = await tool.execute("call-empty", { mode: "local" }, undefined, undefined, {} as never);
    expect(textOf(emptyRes)).toContain("Phones: 0 on this computer");
    expect(emptyRes.structuredContent).toEqual({ action: "list", phones: [] });
  });

  test("lusor_devices fails when local CLI exits non-zero instead of returning an empty list", async () => {
    const dir = makeTempDir();
    const tool = getDevicesTool();
    delete process.env.LUSOR_API_KEY;
    process.env.LUSOR_CLI_BIN = makeFakeCli(dir, "exit-1", "console.log(JSON.stringify({ error: 'adb daemon crashed' })); process.exit(1);");
    await expect(tool.execute("call-fail", { mode: "local" }, undefined, undefined, {} as never)).rejects.toThrow("adb daemon crashed");
  });
});

describe("partial discovery when cloud or local fails", () => {
  test("preserves local phones and reports cloudError when cloud fails in mixed discovery", async () => {
    const dir = makeTempDir();
    const tool = getDevicesTool();
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch() {
        return new Response(JSON.stringify({ error: "service_unavailable", message: "cloud outage" }), {
          status: 503,
          headers: { "content-type": "application/json" },
        });
      },
    });
    try {
      process.env.LUSOR_API_KEY = "test-cloud-key";
      process.env.LUSOR_API_URL = `http://127.0.0.1:${server.port}`;
      process.env.LUSOR_CLI_BIN = makeFakeCli(
        dir,
        "local-ok",
        "console.log(JSON.stringify([{ serial: 'emulator-5554', state: 'device', model: 'Pixel_8' }]));",
      );

      const res = await tool.execute("call-mixed", {}, undefined, undefined, {} as never);
      const text = textOf(res);
      expect(text).toContain("Phones: 1 on this computer; Lusor Cloud unavailable");
      expect(text).toContain("Lusor Cloud: unavailable.");
      expect(text).toContain("503");
      expect(text).toContain("id emulator-5554");
      expect(res.structuredContent).toMatchObject({
        action: "list",
        phones: [
          {
            id: "emulator-5554",
            mode: "local",
            connected: true,
            state: "ready",
            platform: "android",
            model: "Pixel_8",
          },
        ],
      });
      expect((res.structuredContent as { cloudError?: string }).cloudError).toContain("503");
      expect((res.structuredContent as { localError?: string }).localError).toBeUndefined();
    } finally {
      server.stop(true);
    }
  });

  test("preserves multi-line cloud guidance (401) while keeping local phones visible", async () => {
    const dir = makeTempDir();
    const tool = getDevicesTool();
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch() {
        return new Response(JSON.stringify({ error: "unauthorized", message: "invalid api key" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        });
      },
    });
    try {
      process.env.LUSOR_API_KEY = "bad-key";
      process.env.LUSOR_API_URL = `http://127.0.0.1:${server.port}`;
      process.env.LUSOR_CLI_BIN = makeFakeCli(dir, "local-empty", "console.log('[]');");

      const res = await tool.execute("call-mixed-401", {}, undefined, undefined, {} as never);
      const text = textOf(res);
      expect(text).toContain("Phones: 0 on this computer; Lusor Cloud unavailable");
      expect(text).toContain("Check LUSOR_API_KEY.");
      expect((res.structuredContent as { cloudError?: string }).cloudError).toContain("Check LUSOR_API_KEY.");
    } finally {
      server.stop(true);
    }
  });

  test("cloud-only mode still fails when cloud fails or credentials are missing", async () => {
    const tool = getDevicesTool();
    delete process.env.LUSOR_API_KEY;
    await expect(tool.execute("call-cloud-nokey", { mode: "cloud" }, undefined, undefined, {} as never)).rejects.toThrow(/LUSOR_API_KEY is not set/);

    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch() {
        return new Response(JSON.stringify({ error: "service_unavailable", message: "cloud down" }), {
          status: 503,
          headers: { "content-type": "application/json" },
        });
      },
    });
    try {
      process.env.LUSOR_API_KEY = "test-key";
      process.env.LUSOR_API_URL = `http://127.0.0.1:${server.port}`;
      await expect(tool.execute("call-cloud-503", { mode: "cloud" }, undefined, undefined, {} as never)).rejects.toThrow(/503/);
    } finally {
      server.stop(true);
    }
  });

  test("fails truthfully when credentials are absent and local fails, or when both sources fail", async () => {
    const dir = makeTempDir();
    const tool = getDevicesTool();
    const missingBin = join(dir, "secret-missing-cli");

    delete process.env.LUSOR_API_KEY;
    process.env.LUSOR_CLI_BIN = missingBin;
    await expect(tool.execute("call-nokey-localfail", {}, undefined, undefined, {} as never)).rejects.toThrow(/LUSOR_CLI_BIN/);

    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch() {
        return new Response(JSON.stringify({ error: "service_unavailable", message: "cloud down" }), {
          status: 503,
          headers: { "content-type": "application/json" },
        });
      },
    });
    try {
      process.env.LUSOR_API_KEY = "test-key";
      process.env.LUSOR_API_URL = `http://127.0.0.1:${server.port}`;
      process.env.LUSOR_CLI_BIN = missingBin;
      await expect(tool.execute("call-both-fail", {}, undefined, undefined, {} as never)).rejects.toThrow(
        /Could not list phones from Lusor Cloud or on this computer/,
      );
    } finally {
      server.stop(true);
    }
  });

  test("preserves cloud phones and marks local discovery unavailable when local fails in mixed mode", async () => {
    const dir = makeTempDir();
    const tool = getDevicesTool();
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch(req) {
        const url = new URL(req.url);
        if (url.pathname === "/v1/me") {
          return new Response(JSON.stringify({ data: { workspaceId: "ws_test" } }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "dev_cloud_1",
                name: "Cloud Pixel",
                platform: "android",
                tier: "cloud_managed",
                connected: true,
                pairedAt: "2026-01-01T00:00:00.000Z",
              },
            ],
            devices: [
              {
                id: "dev_cloud_1",
                name: "Cloud Pixel",
                platform: "android",
                tier: "cloud_managed",
                connected: true,
                pairedAt: "2026-01-01T00:00:00.000Z",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    });
    try {
      process.env.LUSOR_API_KEY = "test-key";
      process.env.LUSOR_API_URL = `http://127.0.0.1:${server.port}`;
      process.env.LUSOR_CLI_BIN = makeFakeCli(dir, "bad-json", "console.log('{}');");

      const res = await tool.execute("call-cloud-ok-local-bad", {}, undefined, undefined, {} as never);
      const text = textOf(res);
      expect(text).toContain("Phones: 1 in Lusor Cloud, 1 connected; local discovery unavailable");
      expect(text).toContain("On this computer: unavailable.");
      expect(text).not.toContain("On this computer: none found.");
      expect(res.structuredContent).toMatchObject({
        action: "list",
        phones: [{ id: "dev_cloud_1", mode: "cloud", connected: true, state: "connected" }],
      });
      expect((res.structuredContent as { localError?: string }).localError).toContain("expected a JSON array of devices");
    } finally {
      server.stop(true);
    }
  });
});

describe("safe CLI launcher guidance", () => {
  test("produces distinct non-leaking messages for default missing, explicit missing, and permission denied", () => {
    const defaultMissing = formatCliLaunchError("ENOENT", false);
    const explicitMissing = formatCliLaunchError("ENOENT", true);
    const explicitDenied = formatCliLaunchError("EACCES", true);
    const defaultDenied = formatCliLaunchError("EPERM", false);

    expect(defaultMissing).toContain("npm install -g lusor-ai");
    expect(defaultMissing).toContain("PATH");

    expect(explicitMissing).toContain("LUSOR_CLI_BIN");
    expect(explicitMissing).not.toContain("npm install -g lusor-ai");

    expect(explicitDenied).toContain("LUSOR_CLI_BIN");
    expect(explicitDenied).toContain("read permissions for a JS entry file");
    expect(explicitDenied).toContain("execute permissions for a binary");
    expect(explicitDenied).not.toContain("npm install -g lusor-ai");

    expect(defaultDenied).toContain("PATH");
    expect(defaultDenied).toContain("read permissions for a JS entry file");
    expect(defaultDenied).toContain("execute permissions for a binary");
    expect(defaultDenied).not.toContain("npm install -g lusor-ai");

    expect(new Set([defaultMissing, explicitMissing, explicitDenied, defaultDenied]).size).toBe(4);
    expect(formatCliLaunchError(1, false)).toBeUndefined();
  });

  test("explicit missing binary and missing .js file never echo the configured path or suggest installation", async () => {
    const dir = makeTempDir();
    const secretBin = join(dir, "private-token-path", "missing-lusor");
    const secretJs = join(dir, "private-token-path", "missing-cli.js");

    process.env.LUSOR_CLI_BIN = secretBin;
    try {
      await runLusor(["devices"], undefined);
      throw new Error("expected rejection");
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      expect(msg).toContain("LUSOR_CLI_BIN");
      expect(msg).not.toContain(secretBin);
      expect(msg).not.toContain("private-token-path");
      expect(msg).not.toContain("npm install -g lusor-ai");
    }

    process.env.LUSOR_CLI_BIN = secretJs;
    try {
      await runLusor(["devices"], undefined);
      throw new Error("expected rejection");
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      expect(msg).toContain("LUSOR_CLI_BIN");
      expect(msg).not.toContain(secretJs);
      expect(msg).not.toContain("private-token-path");
      expect(msg).not.toContain("npm install -g lusor-ai");
    }
  });

  test("directory ending in .js passed as LUSOR_CLI_BIN maps to invalid-path guidance without leaking path", async () => {
    const dir = makeTempDir();
    const secretDirJs = join(dir, "private-dir.js");
    mkdirSync(secretDirJs);

    process.env.LUSOR_CLI_BIN = secretDirJs;
    try {
      await runLusor(["devices"], undefined);
      throw new Error("expected rejection");
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      expect(msg).toContain("LUSOR_CLI_BIN");
      expect(msg).toContain("not found or is not a file");
      expect(msg).not.toContain("permission denied");
      expect(msg).not.toContain(secretDirJs);
      expect(msg).not.toContain("private-dir.js");
      expect(msg).not.toContain("npm install -g lusor-ai");
    }
  });

  test("non-executable explicit binary gives permission guidance without leaking path or changing permissions", async () => {
    const dir = makeTempDir();
    const nonExec = makeFakeCli(dir, "secret-nonexec-lusor", "console.log('[]');", 0o644);
    process.env.LUSOR_CLI_BIN = nonExec;

    try {
      await runLusor(["devices"], undefined);
      throw new Error("expected rejection");
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      expect(msg).toContain("LUSOR_CLI_BIN");
      expect(msg).toContain("permission denied");
      expect(msg).toContain("chmod +x");
      expect(msg).not.toContain(nonExec);
      expect(msg).not.toContain("secret-nonexec-lusor");
      expect(msg).not.toContain("npm install -g lusor-ai");
    }

    expect(statSync(nonExec).mode & 0o777).toBe(0o644);
  });

  test("default missing CLI and non-executable default lusor on PATH give distinct guidance", async () => {
    const dir = makeTempDir();
    delete process.env.LUSOR_CLI_BIN;

    const resolvedDefault = resolveCliCommand({ PATH: "" }, join(dir, "no-sibling-cli.js"));
    expect(resolvedDefault).toEqual({ file: "lusor", args: [], explicit: false });

    const nonExecOnPath = makeFakeCli(dir, "lusor", "console.log('[]');", 0o644);
    process.env.PATH = dir;
    try {
      await runLusor(["devices"], undefined);
      throw new Error("expected rejection");
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      expect(msg).toContain("permission denied");
      expect(msg).toContain("chmod +x");
      expect(msg).not.toContain(nonExecOnPath);
      expect(msg).not.toContain("npm install -g lusor-ai");
    }
  });

  test("preserves unrelated CLI exit errors and refusals intact", async () => {
    const dir = makeTempDir();
    process.env.LUSOR_CLI_BIN = makeFakeCli(dir, "stderr-fail", "console.error('boom detail'); process.exit(1);");
    await expect(runLusor(["devices"], undefined)).rejects.toThrow(/lusor devices gave no result \(exit 1\):\nboom detail/);

    process.env.LUSOR_CLI_BIN = makeFakeCli(
      dir,
      "refusal",
      "console.log(JSON.stringify({ error: 'device_route_unavailable: custom adb refusal' })); process.exit(2);",
    );
    await expect(runLusor(["devices"], undefined)).rejects.toThrow("device_route_unavailable: custom adb refusal");
  });
});

describe("unauthorized and offline Android devices", () => {
  test("represents unauthorized and offline Android devices distinctly with tailored safe recovery and zero phone actions", async () => {
    const dir = makeTempDir();
    const logPath = join(dir, "invocations.log");
    const tool = getDevicesTool();
    delete process.env.LUSOR_API_KEY;

    process.env.LUSOR_CLI_BIN = makeFakeCli(
      dir,
      "adb-mixed",
      `
      import { appendFileSync } from "node:fs";
      appendFileSync(${JSON.stringify(logPath)}, JSON.stringify(process.argv.slice(2)) + "\\n");
      console.log(JSON.stringify([
        { serial: "R58N12345AB", state: "unauthorized" },
        { serial: "192.168.1.42:5555", state: "offline", model: "Pixel_7", product: "panther", device: "panther" },
        { serial: "emulator-5554", state: "device", model: "Pixel_8" },
        { serial: "http://127.0.0.1:8100", state: "device", platform: "ios", wdaUrl: "http://127.0.0.1:8100", model: "iPhone", iosVersion: "18.1" }
      ]));
      `,
    );

    const listRes = await tool.execute("call-adb-list", { mode: "local" }, undefined, undefined, {} as never);
    const listText = textOf(listRes);
    expect(listText).toContain("Phones: 4 on this computer (2 ready, 1 unauthorized, 1 offline)");
    expect(listText).toContain("id R58N12345AB · android · unauthorized");
    expect(listText).toContain("Unlock the Android phone and accept the debugging authorization prompt on screen");
    expect(listText).toContain("Pixel_7 · id 192.168.1.42:5555 · android · offline");
    expect(listText).toContain("Reconnect the Android phone over USB or re-establish Wireless Debugging / adb connect");
    expect(listText.toLowerCase()).not.toContain("usb only");

    const structured = listRes.structuredContent as {
      action: string;
      phones: Array<{ id: string; connected: boolean; state?: string; nextStep?: string; model?: string; platform?: string }>;
    };
    expect(structured.action).toBe("list");
    expect(structured.phones).toHaveLength(4);

    const unauthorized = structured.phones.find((phone) => phone.id === "R58N12345AB");
    const offline = structured.phones.find((phone) => phone.id === "192.168.1.42:5555");
    const readyAndroid = structured.phones.find((phone) => phone.id === "emulator-5554");
    const readyIos = structured.phones.find((phone) => phone.id === "http://127.0.0.1:8100");

    expect(unauthorized).toMatchObject({
      id: "R58N12345AB",
      connected: false,
      state: "unauthorized",
      platform: "android",
    });
    expect(unauthorized?.nextStep).toContain("accept the debugging authorization prompt");

    expect(offline).toMatchObject({
      id: "192.168.1.42:5555",
      connected: false,
      state: "offline",
      model: "Pixel_7",
      platform: "android",
    });
    expect(offline?.nextStep).toContain("Wireless Debugging");
    expect(offline?.nextStep).not.toBe(unauthorized?.nextStep);

    expect(readyAndroid).toMatchObject({ id: "emulator-5554", connected: true, state: "ready", model: "Pixel_8" });
    expect(readyAndroid?.nextStep).toBeUndefined();
    expect(readyIos).toMatchObject({ id: "http://127.0.0.1:8100", connected: true, state: "ready", platform: "ios" });
    expect(readyIos?.nextStep).toBeUndefined();

    const getUnauthorized = await tool.execute(
      "call-get-unauth",
      { action: "get", device_id: "R58N12345AB", mode: "local" },
      undefined,
      undefined,
      {} as never,
    );
    expect(textOf(getUnauthorized)).toContain("accept the debugging authorization prompt");
    expect(getUnauthorized.structuredContent).toMatchObject({
      action: "get",
      phone: { id: "R58N12345AB", connected: false, state: "unauthorized" },
    });

    const getOffline = await tool.execute(
      "call-get-offline",
      { action: "get", device_id: "192.168.1.42:5555", mode: "local" },
      undefined,
      undefined,
      {} as never,
    );
    expect(textOf(getOffline)).toContain("Wireless Debugging");
    expect(getOffline.structuredContent).toMatchObject({
      action: "get",
      phone: { id: "192.168.1.42:5555", connected: false, state: "offline", model: "Pixel_7" },
    });

    const invocations = readFileSync(logPath, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(invocations).toEqual([["devices"], ["devices"], ["devices"]]);
  });
});
