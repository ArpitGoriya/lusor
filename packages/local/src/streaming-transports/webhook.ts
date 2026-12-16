import type { Transport, TransportEvent, WebhookTransportConfig } from "./types.js";

export function createWebhookTransport(config: WebhookTransportConfig): Transport {
  const filterSet = config.filter?.events
    ? new Set(config.filter.events)
    : null;

  return {
    name: "webhook",

    async emit(event: TransportEvent): Promise<void> {
      if (filterSet && !filterSet.has(event.event)) return;

      const body = JSON.stringify({
        event: event.event,
        ts: event.ts,
        sessionId: event.sessionId,
        payload: event.payload,
      });

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...config.headers,
      };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);

      try {
        const resp = await fetch(config.url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        if (!resp.ok) {
          console.warn(
            `[streaming:webhook] POST ${config.url} returned ${resp.status}: ${await resp.text().catch(() => "")}`,
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[streaming:webhook] POST ${config.url} failed: ${msg}`);
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
