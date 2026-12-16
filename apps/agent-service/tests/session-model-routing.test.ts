import { describe, expect, it } from "bun:test";
import { resolveSessionModel, selectServingModelSpec, splitModelSpec } from "../src/session.js";
import type { RunConfig } from "../src/types.js";

const baseReq: RunConfig = {
  session_id: "sess-1",
  task: "check routing",
  device_api_url: "http://127.0.0.1:8000",
  control_url: "http://127.0.0.1:8080",
  completion_id: "comp-1",
};

describe("session model routing", () => {
  it("splits provider and model id including nested router model ids", () => {
    expect(splitModelSpec("alpha/model-a")).toEqual({ provider: "alpha", modelId: "model-a" });
    expect(splitModelSpec("router/alpha/model-a")).toEqual({ provider: "router", modelId: "alpha/model-a" });
    expect(splitModelSpec("bare-model")).toEqual({ provider: "bare-model", modelId: "" });
  });

  it("keeps asked model when a customer key is present and maps via servingSpec otherwise", () => {
    let calls = 0;
    const servingSpec = (spec: string) => {
      calls += 1;
      return `router/${spec}`;
    };

    expect(selectServingModelSpec("alpha/model-a", { provider: "alpha" }, servingSpec)).toBe("alpha/model-a");
    expect(calls).toBe(0);

    expect(selectServingModelSpec("alpha/model-a", undefined, servingSpec)).toBe("router/alpha/model-a");
    expect(calls).toBe(1);
  });

  it("resolves customerKey from asked provider before calling servingSpec on managed runs", async () => {
    const order: string[] = [];
    const resolved = await resolveSessionModel(
      {
        customerKey: async (_req, provider, apiBaseUrl) => {
          order.push(`customerKey:${provider}:${apiBaseUrl}`);
          return undefined;
        },
        servingSpec: (spec) => {
          order.push(`servingSpec:${spec}`);
          return `router/${spec}`;
        },
      },
      baseReq,
      "alpha/model-a",
      "https://api.example.test",
    );

    expect(order).toEqual([
      "customerKey:alpha:https://api.example.test",
      "servingSpec:alpha/model-a",
    ]);
    expect(resolved).toEqual({
      customerKey: undefined,
      modelSpec: "router/alpha/model-a",
      provider: "router",
      modelId: "alpha/model-a",
    });
  });

  it("keeps direct provider and skips servingSpec when customerKey resolves", async () => {
    const order: string[] = [];
    const resolved = await resolveSessionModel(
      {
        customerKey: async (_req, provider) => {
          order.push(`customerKey:${provider}`);
          return { provider };
        },
        servingSpec: (spec) => {
          order.push(`servingSpec:${spec}`);
          return `router/${spec}`;
        },
      },
      baseReq,
      "alpha/model-a",
      "https://api.example.test",
    );

    expect(order).toEqual(["customerKey:alpha"]);
    expect(resolved).toEqual({
      customerKey: { provider: "alpha" },
      modelSpec: "alpha/model-a",
      provider: "alpha",
      modelId: "model-a",
    });
  });

  it("propagates customerKey failures without calling servingSpec", async () => {
    let servingCalled = false;
    await expect(
      resolveSessionModel(
        {
          customerKey: async () => {
            throw new Error("key check failed");
          },
          servingSpec: (spec) => {
            servingCalled = true;
            return `router/${spec}`;
          },
        },
        baseReq,
        "alpha/model-a",
        "https://api.example.test",
      ),
    ).rejects.toThrow("key check failed");
    expect(servingCalled).toBe(false);
  });
});
