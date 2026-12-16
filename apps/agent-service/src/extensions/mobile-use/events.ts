import { MAP_EVENT_ITEMS_BYTES } from "@lusor/local/map-event";

const EVENT_STRING_MAX_BYTES = 16 * 1024;
const EVENT_DATA_MAX_BYTES = 64 * 1024;
const EVENT_TRUNCATED_MARKER = "…[truncated]";
const EVENT_TEXT_ENCODER = new TextEncoder();
const EVENT_TEXT_DECODER = new TextDecoder();

function eventJsonBytes(value: unknown): number {
  return EVENT_TEXT_ENCODER.encode(JSON.stringify(value) ?? "null").byteLength;
}

function truncateEventString(value: string, maxBytes = EVENT_STRING_MAX_BYTES): string {
  const encoded = EVENT_TEXT_ENCODER.encode(value);
  if (encoded.byteLength <= maxBytes) return value;

  const markerBytes = EVENT_TEXT_ENCODER.encode(EVENT_TRUNCATED_MARKER).byteLength;
  const prefixBudget = Math.max(0, maxBytes - markerBytes);
  let prefixEnd = Math.min(prefixBudget, encoded.byteLength);
  while (prefixEnd > 0 && (encoded[prefixEnd]! & 0xc0) === 0x80) prefixEnd--;
  return EVENT_TEXT_DECODER.decode(encoded.subarray(0, prefixEnd)) + EVENT_TRUNCATED_MARKER;
}

export function capEventStringFields(value: unknown, ancestors = new WeakSet<object>()): unknown {
  if (typeof value === "string") return truncateEventString(value);
  if (typeof value === "bigint") return truncateEventString(String(value));
  if (value === null || typeof value === "number" || typeof value === "boolean") return value;
  if (value === undefined || typeof value === "function" || typeof value === "symbol") return undefined;
  if (typeof value !== "object") return value;
  if (ancestors.has(value)) return EVENT_TRUNCATED_MARKER;

  ancestors.add(value);
  let capped: unknown;
  if (Array.isArray(value)) {
    capped = value.map((item) => capEventStringFields(item, ancestors) ?? null);
  } else {
    const record: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const cappedItem = capEventStringFields(item, ancestors);
      if (cappedItem !== undefined) record[key] = cappedItem;
    }
    capped = record;
  }
  ancestors.delete(value);
  return capped;
}

function truncateEventJsonValue(value: unknown, targetBytes: number): unknown {
  const markerJsonBytes = eventJsonBytes(EVENT_TRUNCATED_MARKER);
  if (targetBytes <= markerJsonBytes) return EVENT_TRUNCATED_MARKER;

  if (typeof value === "string") {
    return truncateEventString(
      value,
      Math.min(EVENT_STRING_MAX_BYTES, Math.max(markerJsonBytes, targetBytes - 2)),
    );
  }

  if (Array.isArray(value)) {
    let low = 0;
    let high = value.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const candidate = [...value.slice(0, mid), EVENT_TRUNCATED_MARKER];
      if (eventJsonBytes(candidate) <= targetBytes) low = mid;
      else high = mid - 1;
    }
    if (low > 0) return [...value.slice(0, low), EVENT_TRUNCATED_MARKER];
    if (value.length > 0) {
      const first = truncateEventJsonValue(value[0], targetBytes - markerJsonBytes - 3);
      const candidate = [first, EVENT_TRUNCATED_MARKER];
      if (eventJsonBytes(candidate) <= targetBytes) return candidate;
    }
    return [EVENT_TRUNCATED_MARKER];
  }

  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const completeCandidate = {
        ...output,
        [key]: item,
        __truncated__: EVENT_TRUNCATED_MARKER,
      };
      if (eventJsonBytes(completeCandidate) <= targetBytes) {
        output[key] = item;
        continue;
      }

      const baseBytes = eventJsonBytes({ ...output, __truncated__: EVENT_TRUNCATED_MARKER });
      const itemBudget = targetBytes - baseBytes - eventJsonBytes(key) - 3;
      if (itemBudget > markerJsonBytes) {
        const partialCandidate = {
          ...output,
          [key]: truncateEventJsonValue(item, itemBudget),
          __truncated__: EVENT_TRUNCATED_MARKER,
        };
        if (eventJsonBytes(partialCandidate) <= targetBytes) {
          output[key] = partialCandidate[key];
        }
      }
      break;
    }
    output.__truncated__ = EVENT_TRUNCATED_MARKER;
    return eventJsonBytes(output) <= targetBytes ? output : EVENT_TRUNCATED_MARKER;
  }

  return EVENT_TRUNCATED_MARKER;
}

export function eventItemsBudget(rest: Record<string, unknown>): number {
  return Math.max(2048, Math.min(MAP_EVENT_ITEMS_BYTES, EVENT_DATA_MAX_BYTES - eventJsonBytes(capEventStringFields(rest)) - 4096));
}

export function capEventData(data: Record<string, unknown>): Record<string, unknown> {
  const capped = capEventStringFields(data) as Record<string, unknown>;
  if (eventJsonBytes(capped) <= EVENT_DATA_MAX_BYTES) return capped;

  const result = { ...capped };
  const maxAttempts = Math.max(1, Object.keys(result).length * 4);
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const totalBytes = eventJsonBytes(result);
    if (totalBytes <= EVENT_DATA_MAX_BYTES) return result;

    const candidate = Object.keys(result)
      .filter((key) => result[key] !== EVENT_TRUNCATED_MARKER)
      .map((key) => ({ key, size: eventJsonBytes(result[key]) }))
      .sort((a, b) => b.size - a.size)[0];
    if (!candidate) break;

    const { key: candidateKey, size: currentValueBytes } = candidate;
    const overflow = totalBytes - EVENT_DATA_MAX_BYTES;
    const targetBytes = Math.max(
      eventJsonBytes(EVENT_TRUNCATED_MARKER),
      currentValueBytes - overflow - 256,
    );
    const reduced = truncateEventJsonValue(result[candidateKey], targetBytes);
    result[candidateKey] = eventJsonBytes(reduced) < currentValueBytes
      ? reduced
      : EVENT_TRUNCATED_MARKER;
  }

  const fallback: Record<string, unknown> = {};
  for (const key of [
    "call_id", "tool", "iteration", "tool_calls_count", "ui_state_index", "ui_state_url",
    "screenshot_command_id", "emitted_at", "output_mode",
  ]) {
    const value = capped[key];
    if (typeof value === "string") fallback[key] = truncateEventString(value, 1024);
    else if (typeof value === "number" || typeof value === "boolean" || value === null) fallback[key] = value;
  }
  fallback.truncated = EVENT_TRUNCATED_MARKER;
  return eventJsonBytes(fallback) <= EVENT_DATA_MAX_BYTES
    ? fallback
    : { truncated: EVENT_TRUNCATED_MARKER };
}
