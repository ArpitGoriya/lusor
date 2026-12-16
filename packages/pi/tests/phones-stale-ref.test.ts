import { describe, expect, test } from "bun:test";
import { LIMITS } from "../src/format.ts";
import { interactResult } from "../src/phones.ts";

function textOf(res: Awaited<ReturnType<typeof interactResult>>): string {
  const part = res.content.find((entry) => entry.type === "text");
  return part && "text" in part ? part.text : "";
}

function makeElements(count: number, labelPrefix: string) {
  return Array.from({ length: count }, (_, index) => ({
    ref: `e${index}`,
    type: "TextView",
    text: `${labelPrefix} item ${index} ${"x".repeat(48)}`,
    frame: [16, index * 40, 400, 36],
  }));
}

describe("interactResult stale_ref output budgeting", () => {
  test("preserves trailing stale_ref screen and refs when earlier direct actions exceed the output limit", async () => {
    const hugeState = {
      type: "state",
      ok: true,
      seq: 1,
      elements: makeElements(320, "Earlier screen"),
    };
    const trailingStale = {
      type: "tap",
      ok: false,
      code: "stale_ref",
      ref: "e0",
      expectedSeq: 1,
      currentSeq: 2,
      error: "snapshot ref e0 expected seq 1",
      screen: {
        seq: 2,
        elementCount: 2,
        elements: [
          { ref: "e0", text: "Wi-Fi", frame: [24, 200, 300, 60] },
          { ref: "e1", text: "Bluetooth", frame: [24, 280, 300, 60] },
        ],
      },
    };
    const batch = [hugeState, trailingStale];
    const serialized = JSON.stringify(batch);
    expect(serialized.length).toBeGreaterThan(LIMITS.markdown);

    const res = await interactResult(
      "local-batch-1",
      {
        status: "failed",
        output: serialized,
        error: "stale_ref: screen changed",
      },
      true,
      true,
      undefined,
      true,
    );

    const text = textOf(res);
    expect(res.isError).toBe(true);
    expect(text).toContain("Earlier direct actions (1) omitted to keep stale_ref recovery within output limit.");
    expect(text).toContain('"code":"stale_ref"');
    expect(text).toContain('"ref":"e0"');
    expect(text).toContain('"ref":"e1"');
    expect(text).toContain('"text":"Wi-Fi"');
    expect(text).toContain('"text":"Bluetooth"');
    expect(text).not.toContain("more characters not shown");
    expect(text).toContain(
      "stale_ref: the stale action did not tap or type (earlier actions in this direct list already ran). Retry with a ref and seq 2 from the fresh screen in output.",
    );
    expect(res.structuredContent).toMatchObject({
      id: "local-batch-1",
      status: "failed",
      output: batch,
    });
  });

  test("falls back to a state-read hint when the trailing stale_ref fresh screen itself exceeds the output limit", async () => {
    const earlierState = {
      type: "state",
      ok: true,
      seq: 1,
      elements: makeElements(50, "Prior screen"),
    };
    const hugeStale = {
      type: "tap",
      ok: false,
      code: "stale_ref",
      ref: "e0",
      expectedSeq: 1,
      currentSeq: 3,
      error: "snapshot ref e0 expected seq 1",
      screen: {
        seq: 3,
        elementCount: 350,
        elements: makeElements(350, "Fresh screen"),
      },
    };
    const batch = [earlierState, hugeStale];
    expect(JSON.stringify(hugeStale).length).toBeGreaterThan(LIMITS.markdown);

    const res = await interactResult(
      "local-batch-2",
      {
        status: "failed",
        output: JSON.stringify(batch),
        error: "stale_ref: screen changed",
      },
      true,
      true,
      undefined,
      true,
    );

    const text = textOf(res);
    expect(res.isError).toBe(true);
    expect(text).toContain(
      'stale_ref: the stale action did not tap or type (earlier actions in this direct list already ran). The fresh screen did not fit in output; read the screen again with {type:"state"} and retry.',
    );
    expect(text).not.toContain("Retry with a ref");
    expect(text).toContain("more characters not shown");
    expect(res.structuredContent).toMatchObject({
      id: "local-batch-2",
      status: "failed",
      output: batch,
    });
  });

  test("falls back to a state-read hint for a single over-budget stale_ref object", async () => {
    const singleHugeStale = {
      type: "tap",
      ok: false,
      code: "stale_ref",
      ref: "e0",
      expectedSeq: 4,
      currentSeq: 5,
      error: "snapshot ref e0 expected seq 4",
      screen: {
        seq: 5,
        elementCount: 350,
        elements: makeElements(350, "Single fresh screen"),
      },
    };
    expect(JSON.stringify(singleHugeStale).length).toBeGreaterThan(LIMITS.markdown);

    const res = await interactResult(
      "local-single-1",
      {
        status: "failed",
        output: JSON.stringify(singleHugeStale),
        error: "stale_ref: screen changed",
      },
      true,
      true,
      undefined,
      true,
    );

    const text = textOf(res);
    expect(text).toContain(
      'stale_ref: nothing was tapped or typed. The fresh screen did not fit in output; read the screen again with {type:"state"} and retry.',
    );
    expect(text).not.toContain("Retry with a ref");
    expect(res.structuredContent).toMatchObject({
      id: "local-single-1",
      status: "failed",
      output: singleHugeStale,
    });
  });

  test("keeps full batch output and one-turn ref retry hint when the batch fits within the output limit", async () => {
    const batch = [
      { type: "state", ok: true, seq: 1, elements: [{ ref: "e0", text: "Settings" }] },
      {
        type: "tap",
        ok: false,
        code: "stale_ref",
        ref: "e0",
        expectedSeq: 1,
        currentSeq: 2,
        screen: { seq: 2, elements: [{ ref: "e0", text: "Network" }] },
      },
    ];

    const res = await interactResult(
      "local-small-1",
      {
        status: "failed",
        output: JSON.stringify(batch),
        error: "stale_ref: screen changed",
      },
      true,
      true,
      undefined,
      true,
    );

    const text = textOf(res);
    expect(text).not.toContain("Earlier direct actions");
    expect(text).toContain('"text":"Settings"');
    expect(text).toContain('"text":"Network"');
    expect(text).toContain(
      "stale_ref: the stale action did not tap or type (earlier actions in this direct list already ran). Retry with a ref and seq 2 from the fresh screen in output.",
    );
  });

  test("prompts a state read instead of a ref retry when single or batched stale_ref returns empty elements", async () => {
    const singleEmpty = {
      type: "tap",
      ok: false,
      code: "stale_ref",
      ref: "e0",
      expectedSeq: 1,
      currentSeq: 2,
      screen: { seq: 2, elementCount: 0, elements: [] },
    };

    const singleRes = await interactResult(
      "local-empty-single",
      {
        status: "failed",
        output: JSON.stringify(singleEmpty),
        error: "stale_ref: screen changed",
      },
      true,
      true,
      undefined,
      true,
    );

    const singleText = textOf(singleRes);
    expect(singleRes.isError).toBe(true);
    expect(singleText).toContain('stale_ref: nothing was tapped or typed. Read the screen again with {type:"state"} and retry.');
    expect(singleText).not.toContain("Retry with a ref");
    expect(singleText).not.toContain("did not fit in output");
    expect(singleRes.structuredContent).toMatchObject({
      id: "local-empty-single",
      status: "failed",
      output: singleEmpty,
    });

    const batchEmpty = [
      { type: "state", ok: true, seq: 1, elements: [{ ref: "e0", text: "Settings" }] },
      singleEmpty,
    ];

    const batchRes = await interactResult(
      "local-empty-batch",
      {
        status: "failed",
        output: JSON.stringify(batchEmpty),
        error: "stale_ref: screen changed",
      },
      true,
      true,
      undefined,
      true,
    );

    const batchText = textOf(batchRes);
    expect(batchRes.isError).toBe(true);
    expect(batchText).toContain(
      'stale_ref: the stale action did not tap or type (earlier actions in this direct list already ran). Read the screen again with {type:"state"} and retry.',
    );
    expect(batchText).not.toContain("Retry with a ref");
    expect(batchText).not.toContain("did not fit in output");
    expect(batchRes.structuredContent).toMatchObject({
      id: "local-empty-batch",
      status: "failed",
      output: batchEmpty,
    });
  });

  test("prompts a state read when single or batched stale_ref elements lack non-empty string refs", async () => {
    const refLessStale = {
      type: "tap",
      ok: false,
      code: "stale_ref",
      ref: "e0",
      expectedSeq: 3,
      currentSeq: 4,
      screen: {
        seq: 4,
        elementCount: 2,
        elements: [
          { text: "Wi-Fi", frame: [24, 200, 300, 60] },
          { ref: "", text: "Bluetooth", frame: [24, 280, 300, 60] },
        ],
      },
    };

    const singleRes = await interactResult(
      "local-refless-single",
      {
        status: "failed",
        output: JSON.stringify(refLessStale),
        error: "stale_ref: screen changed",
      },
      true,
      true,
      undefined,
      true,
    );

    const singleText = textOf(singleRes);
    expect(singleRes.isError).toBe(true);
    expect(singleText).toContain('stale_ref: nothing was tapped or typed. Read the screen again with {type:"state"} and retry.');
    expect(singleText).not.toContain("Retry with a ref");
    expect(singleText).not.toContain("did not fit in output");

    const batchRefLess = [
      { type: "state", ok: true, seq: 3, elements: [{ ref: "e0", text: "Settings" }] },
      refLessStale,
    ];

    const batchRes = await interactResult(
      "local-refless-batch",
      {
        status: "failed",
        output: JSON.stringify(batchRefLess),
        error: "stale_ref: screen changed",
      },
      true,
      true,
      undefined,
      true,
    );

    const batchText = textOf(batchRes);
    expect(batchRes.isError).toBe(true);
    expect(batchText).toContain(
      'stale_ref: the stale action did not tap or type (earlier actions in this direct list already ran). Read the screen again with {type:"state"} and retry.',
    );
    expect(batchText).not.toContain("Retry with a ref");
    expect(batchText).not.toContain("did not fit in output");
  });
});
