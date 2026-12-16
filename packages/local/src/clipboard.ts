import type { ClipboardOutcome, ClipboardRequest, DeviceDriver } from "./device-driver.js";

const CLIPBOARD_SET_MAX_BYTES = 64 * 1024;
const TIMEOUT_MS = { android: 10_000, ios: 15_000 } as const;

type ClipboardFailure = "not_supported" | "too_long" | "failed";
type ClipboardRefusal = { ok: false; code: ClipboardFailure; reason: string };
type ClipboardRead = { ok: true; text: string } | ClipboardRefusal;
type ClipboardWrite = { ok: true } | ClipboardRefusal;

interface ClipboardInput {
  driver: Pick<DeviceDriver, "clipboard">;
  platform: "android" | "ios";
  signal?: AbortSignal;
}

const failed = (reason: string): ClipboardRefusal => ({ ok: false, code: "failed", reason });

const IOS_UNSUPPORTED: Record<string, string> = {
  platform: "the phone is not an iPhone",
  native: "this iPhone's connection has no clipboard access",
  driver: "this iPhone's driver has no clipboard access; reinstalling the driver adds it",
};

function refusal(outcome: Extract<ClipboardOutcome, { answered: false }>, platform: ClipboardInput["platform"]): ClipboardRefusal {
  let body: unknown;
  try { body = JSON.parse(outcome.body); } catch {}
  const fields = body && typeof body === "object" ? body : {};
  const reason = "reason" in fields && typeof fields.reason === "string" ? fields.reason : undefined;
  if (outcome.status === 501) {
    if (reason) return { ok: false, code: "not_supported", reason };
    const key = "unsupported" in fields ? String(fields.unsupported ?? "") : "";
    const why = platform === "ios" ? IOS_UNSUPPORTED[key] ?? "this iPhone's clipboard is not reachable" : "this phone's clipboard is not reachable";
    return { ok: false, code: "not_supported", reason: `${why} (${key || "unknown"})` };
  }
  if (outcome.status === 413) return { ok: false, code: "too_long", reason: "the clipboard text is longer than can be passed through" };
  if (reason) return failed(reason);
  if (outcome.status === 404) return failed("the phone is not connected, or the server cannot reach its clipboard yet");
  return failed(`the phone refused the clipboard request (HTTP ${outcome.status})`);
}

async function clipboard(input: ClipboardInput, request: ClipboardRequest): Promise<{ ok: true; reply: { text?: unknown; ok?: unknown } } | ClipboardRefusal> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS[input.platform]);
  const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;
  try {
    const outcome = await input.driver.clipboard(request, signal);
    return outcome.answered ? { ok: true, reply: outcome.reply } : refusal(outcome, input.platform);
  } catch {
    return failed(input.signal?.aborted ? "cancelled" : timeout.aborted ? "the phone did not answer in time" : "no device connection");
  }
}

export async function readClipboard(input: ClipboardInput): Promise<ClipboardRead> {
  const r = await clipboard(input, { action: "get" });
  if (!r.ok) return r;
  return typeof r.reply.text === "string" ? { ok: true, text: r.reply.text } : failed("the phone's answer could not be read");
}

export async function writeClipboard(input: ClipboardInput & { text: string }): Promise<ClipboardWrite> {
  const bytes = Buffer.byteLength(input.text, "utf8");
  if (bytes > CLIPBOARD_SET_MAX_BYTES) {
    return { ok: false, code: "too_long", reason: `the text is ${bytes} bytes of UTF-8; at most ${CLIPBOARD_SET_MAX_BYTES} fit` };
  }
  const r = await clipboard(input, { action: "set", text: input.text });
  if (!r.ok) return r;
  return r.reply.ok === true ? { ok: true } : failed("the phone did not confirm the clipboard was set");
}
