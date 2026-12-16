import { describe, expect, test } from "bun:test";
import {
  createInteractEngine,
  parseSnapshotRef,
  StaleRefError,
  type InteractCheckerAnswer,
  type InteractCheckerImage,
  type InteractCheckerQuestion,
  type InteractDispatchRequest,
  type InteractElement,
  type InteractReadSource,
  type InteractScreenInput,
  type InteractSize,
  type InteractTransport,
} from "../src/interact-engine.js";

const IOS_SIZE: InteractSize = { width: 393, height: 852 };
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function makeElements(src?: InteractReadSource): InteractElement[] {
  return [
    { index: 1, label: "General", desc: "Open general", ident: "com.example:id/general", cls: "Cell", frame: [16, 120, 360, 44], ...(src ? { src } : {}) },
    { index: 2, label: "Search", desc: "Search bar", ident: "com.example:id/search", cls: "TextField", frame: [16, 200, 360, 44], ...(src ? { src } : {}) },
    { index: 3, label: "", desc: "Profile button", ident: "com.example:id/profile", cls: "Button", frame: [320, 60, 44, 44], ...(src ? { src } : {}) },
  ];
}

function makeHarness(readMode: "hybrid" | "screen" = "hybrid") {
  const dispatched: InteractDispatchRequest[] = [];
  let readCalls = 0;
  let shotCalls = 0;
  let checkerCalls = 0;

  const ask = async (
    _purpose: string,
    _images: Record<string, InteractCheckerImage>,
    qs: Record<string, InteractCheckerQuestion>,
  ): Promise<Record<string, InteractCheckerAnswer>> => {
    checkerCalls++;
    const answers: Record<string, InteractCheckerAnswer> = {};
    for (const [key, q] of Object.entries(qs)) {
      answers[key] = q.type === "box"
        ? { box: { left: 0.4, right: 0.6, top: 0.4, bottom: 0.5 }, confidence: 0.92 }
        : { noul: 0.96 };
    }
    return answers;
  };

  const makeScreen = (): InteractScreenInput<InteractElement> => ({
    text: `screen-${readCalls}`,
    els: makeElements(readMode === "screen" ? "screen" : undefined),
    size: IOS_SIZE,
    source: readMode === "screen" ? "screen" : "tree",
    settled: true,
  });

  const transport: InteractTransport<InteractElement> = {
    platform: "ios",
    readMode,
    size: () => IOS_SIZE,
    shot: async () => {
      shotCalls++;
      return { data: TINY_PNG_BASE64, mimeType: "image/png", px: IOS_SIZE };
    },
    ask,
    readScreen: async () => {
      readCalls++;
      return makeScreen();
    },
    dispatch: async (req) => {
      dispatched.push(req);
      return { ok: true };
    },
  };

  return {
    engine: createInteractEngine(transport),
    dispatched,
    counts: () => ({ readCalls, shotCalls, checkerCalls }),
  };
}

describe("InteractEngine snapshot refs", () => {
  test("stamps monotonic seq and e0..eN refs across adoptRead, fresh reads, and captures", async () => {
    const h = makeHarness("hybrid");
    expect(h.engine.snapshotSeq).toBe(0);
    expect(h.engine.snapshotRefs()).toEqual([]);

    const adopted = h.engine.adoptRead({
      text: "initial",
      els: makeElements(),
      size: IOS_SIZE,
      source: "tree",
      settled: true,
    });
    expect(adopted.seq).toBe(1);
    expect(adopted.els.map((e) => e.ref)).toEqual(["e0", "e1", "e2"]);
    expect(adopted.refs?.map((r) => ({ ref: r.ref, seq: r.seq, label: r.semanticLabel }))).toEqual([
      { ref: "e0", seq: 1, label: "General" },
      { ref: "e1", seq: 1, label: "Search" },
      { ref: "e2", seq: 1, label: "Profile button" },
    ]);

    const reused = await h.engine.read({ fresh: false });
    expect(reused.reused).toBe(true);
    expect(reused.screen.seq).toBe(1);

    const fresh = await h.engine.read({ fresh: true });
    expect(fresh.reused).toBe(false);
    expect(fresh.screen.seq).toBe(2);
    expect(h.engine.resolveSnapshotRef("e0", 1)).toBeNull();
    expect(h.engine.resolveSnapshotRef("e0", 2)?.semanticLabel).toBe("General");
    expect(h.engine.resolveSnapshotRef("s2:e1")?.semanticLabel).toBe("Search");
  });

  test("direct { ref, seq } tap and fill dispatch with 0 checker and 0 shot calls", async () => {
    for (const readMode of ["hybrid", "screen"] as const) {
      const h = makeHarness(readMode);
      const initial = await h.engine.read({ fresh: true });
      const seq1 = initial.screen.seq;

      const tapRes = await h.engine.tap({ ref: "e0", seq: seq1 });
      expect(tapRes.ok).toBe(true);
      expect(tapRes.located?.by).toBe("ref");
      expect(tapRes.point).toEqual({ x: 196, y: 142 });
      expect(tapRes.ref).toBe("e0");
      expect(tapRes.screen?.seq).toBe(seq1 + 1);

      const seq2 = tapRes.screen!.seq;
      const fillRes = await h.engine.fill({ ref: `s${seq2}:e1`, text: "coffee" });
      expect(fillRes.ok).toBe(true);
      expect(fillRes.located?.by).toBe("ref");
      expect(fillRes.point).toEqual({ x: 196, y: 222 });
      expect(fillRes.screen?.seq).toBe(seq2 + 1);

      const tapAt = await h.engine.tap({ ref: "@e2", capture: false });
      expect(tapAt.ok).toBe(true);
      expect(tapAt.point).toEqual({ x: 342, y: 82 });

      expect(h.dispatched.map((d) => d.verb)).toEqual(["tap", "tap", "type", "tap"]);
      expect(h.counts().checkerCalls).toBe(0);
      expect(h.counts().shotCalls).toBe(0);
    }
  });

  test("stale seq returns StaleRefError carrying active screen with 0 dispatches and 0 checker calls", async () => {
    const h = makeHarness("hybrid");
    const first = await h.engine.read({ fresh: true });
    const second = await h.engine.read({ fresh: true });
    expect(first.screen.seq).toBe(1);
    expect(second.screen.seq).toBe(2);

    const stale = await h.engine.tap({ ref: "e0", seq: first.screen.seq });
    expect(stale.ok).toBe(false);
    expect(stale.staleRef).toBeInstanceOf(StaleRefError);
    expect(stale.staleRef?.expectedSeq).toBe(1);
    expect(stale.staleRef?.currentSeq).toBe(2);
    expect(stale.staleRef?.screen?.seq).toBe(2);
    expect(h.dispatched).toHaveLength(0);
    expect(h.counts()).toEqual({ readCalls: 2, shotCalls: 0, checkerCalls: 0 });
  });

  test("invalidate() clears active refs without advancing mutationSeq and recovers in 1 turn", async () => {
    const h = makeHarness("hybrid");
    const first = await h.engine.read({ fresh: true });
    const seq1 = first.screen.seq;
    expect(h.engine.mutationSeq).toBe(0);

    h.engine.invalidate();
    expect(h.engine.mutationSeq).toBe(0);
    expect(h.engine.currentRead).toBeNull();
    expect(h.engine.snapshotRefs()).toEqual([]);

    const stale = await h.engine.fill({ ref: "e1", seq: seq1, text: "tea" });
    expect(stale.ok).toBe(false);
    expect(stale.staleRef).toBeInstanceOf(StaleRefError);
    expect(stale.staleRef?.screen?.seq).toBeGreaterThan(seq1);
    expect(h.dispatched).toHaveLength(0);

    const recoveredSeq = stale.staleRef!.screen!.seq;
    const retry = await h.engine.fill({ ref: "e1", seq: recoveredSeq, text: "tea" });
    expect(retry.ok).toBe(true);
    expect(retry.located?.by).toBe("ref");
    expect(h.dispatched.map((d) => d.verb)).toEqual(["tap", "type"]);
    expect(h.counts().checkerCalls).toBe(0);
  });

  test("parseSnapshotRef validates canonical, @-prefixed, and inline-seq formats", () => {
    expect(parseSnapshotRef("e0")).toEqual({ ok: true, ref: "e0", expectedSeq: null });
    expect(parseSnapshotRef("@e12")).toEqual({ ok: true, ref: "e12", expectedSeq: null });
    expect(parseSnapshotRef("s4:e3")).toEqual({ ok: true, ref: "e3", expectedSeq: 4 });
    expect(parseSnapshotRef("e3", 4)).toEqual({ ok: true, ref: "e3", expectedSeq: 4 });
    expect(parseSnapshotRef("s4:e3", 5).ok).toBe(false);
    expect(parseSnapshotRef("e01").ok).toBe(false);
    expect(parseSnapshotRef("").ok).toBe(false);
  });
});
