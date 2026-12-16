import { createWriteStream, mkdirSync, type WriteStream } from "node:fs";
import { dirname } from "node:path";
import type { Transport, TransportEvent, FileTransportConfig } from "./types.js";

export function createFileTransport(config: FileTransportConfig): Transport {
  let stream: WriteStream | null = null;

  function ensureStream(sessionId?: string): WriteStream | null {
    if (stream) return stream;

    const resolvedPath = config.path.replace(/\$\{session_id\}/g, sessionId ?? "unknown");

    try {
      mkdirSync(dirname(resolvedPath), { recursive: true });
      stream = createWriteStream(resolvedPath, { flags: "a", encoding: "utf-8" });
      stream.on("error", (err) => {
        console.error(`[streaming:file] write stream error for ${resolvedPath}:`, err);
        stream = null;
      });
      return stream;
    } catch (err) {
      console.error(`[streaming:file] failed to open ${resolvedPath}:`, err);
      return null;
    }
  }

  return {
    name: "file",

    async emit(event: TransportEvent): Promise<void> {
      const ws = ensureStream(event.sessionId);
      if (!ws) return;

      try {
        const line = JSON.stringify({
          event: event.event,
          ts: event.ts,
          sessionId: event.sessionId,
          payload: event.payload,
        });
        ws.write(line + "\n");
      } catch (err) {
        console.error("[streaming:file] serialize error:", err);
      }
    },

    async close(): Promise<void> {
      const current = stream;
      if (!current) return;
      await new Promise<void>((resolve, reject) => {
        current.end(() => resolve());
        current.on("error", reject);
      });
      stream = null;
    },
  };
}
