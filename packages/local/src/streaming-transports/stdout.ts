import type { Transport, TransportEvent, StdoutTransportConfig } from "./types.js";

export function createStdoutTransport(_config: StdoutTransportConfig): Transport {
  return {
    name: "stdout",
    async emit(event: TransportEvent): Promise<void> {
      try {
        const line = JSON.stringify({
          event: event.event,
          ts: event.ts,
          sessionId: event.sessionId,
          payload: event.payload,
        });
        process.stdout.write(line + "\n");
      } catch (err) {
        console.error("[streaming:stdout] write error:", err);
      }
    },
  };
}
