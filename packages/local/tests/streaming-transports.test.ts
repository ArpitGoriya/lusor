import { describe, expect, test } from "bun:test";
import { createTransport } from "../src/streaming-transports/index.js";

describe("createTransport", () => {
  test("creates valid built-in transports", () => {
    expect(createTransport({ type: "stdout" }).name).toBe("stdout");
    expect(createTransport({ type: "file", path: "/tmp/lusor-transport-test.ndjson" }).name).toBe("file");
    expect(createTransport({ type: "webhook", url: "https://example.com/events" }).name).toBe("webhook");
  });

  test("rejects malformed built-in configs and unknown transport types cleanly", () => {
    expect(() => createTransport({ type: "file" })).toThrow(/file.*path/i);
    expect(() => createTransport({ type: "file", path: "   " })).toThrow(/file.*path/i);
    expect(() => createTransport({ type: "file", path: "/tmp/a.ndjson", format: "csv" })).toThrow(/format/i);
    expect(() => createTransport({ type: "webhook" })).toThrow(/webhook.*url/i);
    expect(() => createTransport({ type: "webhook", url: "https://example.com", headers: { Authorization: 123 } })).toThrow(/headers/i);
    expect(() => createTransport({ type: "webhook", url: "https://example.com", filter: { events: [42] } })).toThrow(/filter\.events/i);
    expect(() => createTransport({ type: "sse" })).toThrow(/sse.*bind/i);
    expect(() => createTransport({ type: "sse", bind: "127.0.0.1:0", cors_origin: 123 })).toThrow(/cors_origin/i);
    expect(() => createTransport({ type: "custom-unknown" })).toThrow(/Unknown transport type/);
  });
});
