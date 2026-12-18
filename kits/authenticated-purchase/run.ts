import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";
import Lusor, { Lusor as LusorApi } from "@lusor/sdk";

type PurchaseStatus = "completed" | "cancelled_by_human" | "failed";

interface PurchaseReceipt {
  status: PurchaseStatus;
  item: string;
  itemPriceUsd: number;
  taxUsd: number;
  totalUsd: number;
  approvalGatePassed: boolean;
  secretExposedToModel: false;
  recording: string;
}

interface HitlPrompt {
  correlationId: string;
  question: string;
}

export interface CheckoutApprovalPayload {
  type: "checkout_approval";
  currency: "USD";
  item: string;
  itemPriceUsd: number;
  taxUsd: number;
  totalUsd: number;
}

export type ParsedHitlQuestion =
  | { kind: "ordinary" }
  | { kind: "checkout_unverified"; reason: string }
  | {
      kind: "checkout_verified";
      item: string;
      itemPriceUsd: number;
      taxUsd: number;
      totalUsd: number;
    };

const CHECKOUT_APPROVAL_RE =
  /\b(?:CHECKOUT_APPROVAL|ORDER_TOTAL_USD|place\s+(?:your\s+|the\s+|this\s+)?order|approve\s+(?:this\s+|the\s+|your\s+)?(?:order|purchase|checkout)|confirm\s+(?:this\s+|the\s+|your\s+)?(?:order|purchase|checkout)|complete\s+(?:this\s+|the\s+|your\s+)?(?:order|purchase|checkout)|proceed\s+with\s+(?:this\s+|the\s+|your\s+)?(?:order|purchase|checkout)|final\s+checkout|order\s+approval|checkout\s+approval|ready\s+to\s+(?:order|purchase|buy))\b/i;

const JSON_CHECKOUT_TERM_RE =
  /\b(?:checkout|total|currency|order)\b|checkout_approval|totalUsd|itemPriceUsd|taxUsd|orderTotalUsd|totalDue/i;

const CHECKOUT_ATTEMPT_KEYS = [
  "totalUsd",
  "itemPriceUsd",
  "taxUsd",
  "currency",
  "orderTotalUsd",
  "totalDue",
] as const;

const CHECKOUT_APPROVAL_KEYS = [
  "type",
  "currency",
  "item",
  "itemPriceUsd",
  "taxUsd",
  "totalUsd",
] as const;

const CHECKOUT_APPROVAL_KEY_SET: ReadonlySet<string> = new Set(CHECKOUT_APPROVAL_KEYS);

const CHECKOUT_APPROVAL_FORMAT =
  '{"type":"checkout_approval","currency":"USD","item":"<exact item name>","itemPriceUsd":7.98,"taxUsd":0.70,"totalUsd":8.68}';

type JsonContainer =
  | { kind: "object"; keys: Set<string>; expectingKey: boolean }
  | { kind: "array" };

interface JsonKeyScan {
  keys: ReadonlySet<string>;
  duplicateKeys: string[];
}

function readJsonStringEnd(raw: string, start: number): number {
  let i = start + 1;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === '"') {
      return i + 1;
    }
    i += 1;
  }
  return raw.length;
}

function scanJsonObjectKeys(raw: string): JsonKeyScan {
  const stack: JsonContainer[] = [];
  const allKeys = new Set<string>();
  const duplicateKeys = new Set<string>();

  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '"') {
      const end = readJsonStringEnd(raw, i);
      const top = stack[stack.length - 1];
      if (top?.kind === "object" && top.expectingKey) {
        const decoded: unknown = JSON.parse(raw.slice(i, end));
        if (typeof decoded === "string") {
          allKeys.add(decoded);
          if (top.keys.has(decoded)) {
            duplicateKeys.add(decoded);
          } else {
            top.keys.add(decoded);
          }
        }
        top.expectingKey = false;
      }
      i = end;
      continue;
    }

    if (ch === "{") {
      stack.push({ kind: "object", keys: new Set<string>(), expectingKey: true });
    } else if (ch === "}") {
      stack.pop();
    } else if (ch === "[") {
      stack.push({ kind: "array" });
    } else if (ch === "]") {
      stack.pop();
    } else if (ch === ":") {
      const top = stack[stack.length - 1];
      if (top?.kind === "object") {
        top.expectingKey = false;
      }
    } else if (ch === ",") {
      const top = stack[stack.length - 1];
      if (top?.kind === "object") {
        top.expectingKey = true;
      }
    }
    i += 1;
  }

  return { keys: allKeys, duplicateKeys: [...duplicateKeys] };
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isValidUsdAmount(value: unknown): value is number {
  if (!isFiniteNumber(value) || value < 0) {
    return false;
  }
  const scaled = value * 100;
  const roundedCents = Math.round(scaled);
  return Number.isSafeInteger(roundedCents) && Math.abs(scaled - roundedCents) < 1e-6;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

export function parseCheckoutApprovalPrompt(question: string): ParsedHitlQuestion {
  const trimmed = question.trim();
  const parsed = parseJsonObject(trimmed);

  if (!parsed) {
    if (
      CHECKOUT_APPROVAL_RE.test(trimmed) ||
      (trimmed.startsWith("{") && JSON_CHECKOUT_TERM_RE.test(trimmed))
    ) {
      return {
        kind: "checkout_unverified",
        reason: `checkout approval prompt must be a raw JSON object matching ${CHECKOUT_APPROVAL_FORMAT}`,
      };
    }
    return { kind: "ordinary" };
  }

  const scan = scanJsonObjectKeys(trimmed);
  const isCheckoutAttempt =
    parsed.type === "checkout_approval" ||
    CHECKOUT_APPROVAL_RE.test(trimmed) ||
    CHECKOUT_ATTEMPT_KEYS.some((key) => Object.hasOwn(parsed, key) || scan.keys.has(key));

  if (!isCheckoutAttempt) {
    return { kind: "ordinary" };
  }

  if (scan.duplicateKeys.length > 0) {
    return {
      kind: "checkout_unverified",
      reason: `checkout approval JSON contained duplicate key(s): ${scan.duplicateKeys.join(", ")}`,
    };
  }

  const actualKeys = Object.keys(parsed);
  const unexpectedKeys = actualKeys.filter((key) => !CHECKOUT_APPROVAL_KEY_SET.has(key));
  if (unexpectedKeys.length > 0) {
    return {
      kind: "checkout_unverified",
      reason: `checkout approval JSON contained unexpected key(s): ${unexpectedKeys.join(", ")}`,
    };
  }

  const missingKeys = CHECKOUT_APPROVAL_KEYS.filter((key) => !Object.hasOwn(parsed, key));
  if (missingKeys.length > 0) {
    return {
      kind: "checkout_unverified",
      reason: `checkout approval JSON was missing required key(s): ${missingKeys.join(", ")}`,
    };
  }

  if (parsed.type !== "checkout_approval") {
    return {
      kind: "checkout_unverified",
      reason: 'checkout approval JSON "type" must equal "checkout_approval"',
    };
  }

  if (parsed.currency !== "USD") {
    return {
      kind: "checkout_unverified",
      reason: 'checkout approval JSON "currency" must equal "USD"',
    };
  }

  if (typeof parsed.item !== "string" || parsed.item.trim().length === 0) {
    return {
      kind: "checkout_unverified",
      reason: 'checkout approval JSON "item" must be a non-empty string',
    };
  }

  const itemPriceUsd = parsed.itemPriceUsd;
  if (!isValidUsdAmount(itemPriceUsd)) {
    return {
      kind: "checkout_unverified",
      reason: 'checkout approval JSON "itemPriceUsd" must be a valid non-negative USD amount',
    };
  }

  const taxUsd = parsed.taxUsd;
  if (!isValidUsdAmount(taxUsd)) {
    return {
      kind: "checkout_unverified",
      reason: 'checkout approval JSON "taxUsd" must be a valid non-negative USD amount',
    };
  }

  const totalUsd = parsed.totalUsd;
  if (!isValidUsdAmount(totalUsd)) {
    return {
      kind: "checkout_unverified",
      reason: 'checkout approval JSON "totalUsd" must be a valid non-negative USD amount',
    };
  }

  const payload: CheckoutApprovalPayload = {
    type: "checkout_approval",
    currency: "USD",
    item: parsed.item.trim(),
    itemPriceUsd: normalizeZero(itemPriceUsd),
    taxUsd: normalizeZero(taxUsd),
    totalUsd: normalizeZero(totalUsd),
  };

  return {
    kind: "checkout_verified",
    item: payload.item,
    itemPriceUsd: payload.itemPriceUsd,
    taxUsd: payload.taxUsd,
    totalUsd: payload.totalUsd,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPurchaseStatus(value: unknown): value is PurchaseStatus {
  return value === "completed" || value === "cancelled_by_human" || value === "failed";
}

function parseHitlPrompt(events: LusorApi.SessionEvent[]): HitlPrompt | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i];
    if (!event || event.type !== "hitl_requested" || !isRecord(event.data)) continue;
    const correlationId = event.data.correlation_id;
    const question = event.data.question;
    if (typeof correlationId === "string" && correlationId.length > 0) {
      return {
        correlationId,
        question: typeof question === "string" && question.length > 0
          ? question
          : JSON.stringify(event.data),
      };
    }
  }
  return null;
}

function parsePurchaseReceipt(
  value: unknown,
  approvalGatePassed: boolean,
  recordingFallback: string,
): PurchaseReceipt | null {
  if (!isRecord(value)) return null;
  if (
    !isPurchaseStatus(value.status) ||
    typeof value.item !== "string" ||
    value.item.length === 0 ||
    !isFiniteNumber(value.itemPriceUsd) ||
    value.itemPriceUsd < 0 ||
    !isFiniteNumber(value.taxUsd) ||
    value.taxUsd < 0 ||
    !isFiniteNumber(value.totalUsd) ||
    value.totalUsd < 0
  ) {
    return null;
  }

  const recording =
    typeof value.recording === "string" && value.recording.length > 0
      ? value.recording
      : recordingFallback;

  return {
    status: value.status,
    item: value.item,
    itemPriceUsd: value.itemPriceUsd,
    taxUsd: value.taxUsd,
    totalUsd: value.totalUsd,
    approvalGatePassed,
    secretExposedToModel: false,
    recording,
  };
}

function parsePositiveNumber(raw: string | undefined, fallback: number, name: string): number {
  if (!raw || raw.trim().length === 0) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number.`);
  }
  return parsed;
}

function parseSecretRefs(raw: string | undefined): string[] {
  const source = raw?.trim() || "amazon.email,amazon.password";
  const refs = source
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  if (refs.length === 0) {
    throw new Error("VAULT_SECRETS must list at least one <slug>.<field> reference.");
  }
  for (const ref of refs) {
    if (!/^[a-z0-9_-]+\.[a-z0-9_-]+$/i.test(ref)) {
      throw new Error(`Invalid Vault secret reference "${ref}". Expected <slug>.<field>.`);
    }
  }
  return refs;
}

async function loadOutputSchema(): Promise<Record<string, unknown>> {
  const raw = await readFile(new URL("./output.schema.json", import.meta.url), "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed)) {
    throw new Error("output.schema.json must contain a JSON object.");
  }
  return parsed;
}

async function askHumanClarification(question: string): Promise<string> {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    console.error("\nHuman input required before checkout:");
    console.error(question);
    const answer = await rl.question('Enter response (or type "cancel" to abort): ');
    return answer.trim();
  } finally {
    rl.close();
  }
}

async function askCheckoutApproval(params: {
  item: string;
  itemPriceUsd: number;
  taxUsd: number;
  totalUsd: number;
  maxTotalUsd: number;
}): Promise<boolean> {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    console.error("\nHuman approval required before placing order:");
    console.error(`Item: ${params.item}`);
    console.error(`Item price: $${params.itemPriceUsd.toFixed(2)} USD`);
    console.error(`Tax: $${params.taxUsd.toFixed(2)} USD`);
    console.error(
      `Verified final total: $${params.totalUsd.toFixed(2)} USD (MAX_TOTAL_USD cap: $${params.maxTotalUsd.toFixed(2)} USD)`,
    );
    const answer = await rl.question('Type "approve" to place the order (anything else cancels): ');
    return answer.trim().toLowerCase() === "approve";
  } finally {
    rl.close();
  }
}

async function resolveRecordingRef(session: ReturnType<Lusor["session"]>): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const rec = await session.recording();
    if (rec.recording_status !== "pending") {
      const firstSegment = rec.data?.segments[0];
      if (firstSegment && typeof firstSegment.url === "string" && firstSegment.url.length > 0) {
        return firstSegment.url;
      }
      return "recording.mp4";
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  return "recording.mp4";
}

async function main(): Promise<void> {
  const apiKey = process.env.LUSOR_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Set LUSOR_API_KEY to an API key from the Lusor app.");
  }

  const itemQuery = process.env.PURCHASE_ITEM?.trim() || "FNTCASE Magnetic Clear Case for iPhone 18 Pro";
  const maxTotalUsd = parsePositiveNumber(process.env.MAX_TOTAL_USD, 15, "MAX_TOTAL_USD");
  const secrets = parseSecretRefs(process.env.VAULT_SECRETS);

  const lusor = new Lusor({ apiKey });
  const schema = await loadOutputSchema();

  const phones = await lusor.devices.list();
  const deviceId = process.env.LUSOR_DEVICE_ID?.trim();
  const phone = deviceId ? phones.find((p) => p.id === deviceId) : phones.find((p) => p.connected);
  if (!phone) {
    throw new Error(
      deviceId
        ? `Phone ${deviceId} not found in this workspace.`
        : "No connected phone found. Connect one in the Lusor app under Phones.",
    );
  }

  const created = await phone.sessions.create({
    "Idempotency-Key": randomUUID(),
    prompt: [
      `Open the Amazon shopping app and find "${itemQuery}".`,
      "If sign-in is required, use the attached workspace Vault secrets without echoing credentials.",
      `Add the matching item to cart and proceed to the final checkout screen. Verify the order total including tax does not exceed $${maxTotalUsd.toFixed(2)} USD.`,
      `Before tapping Place your order, pause and ask the human for explicit approval. Send ONLY the raw JSON object ${CHECKOUT_APPROVAL_FORMAT} with no surrounding prose and no markdown fences.`,
      "Only tap Place your order if the human approves the final checkout prompt. If declined or over budget, cancel checkout and report status cancelled_by_human.",
    ].join(" "),
    schema,
    secrets,
    recording: true,
  });

  const session = lusor.session(created.id);
  const answeredCorrelations = new Set<string>();
  let approvalGatePassed = false;

  const terminalStatuses = new Set<LusorApi.SessionStatusV2>([
    "completed",
    "complete",
    "failed",
    "cancelled",
  ]);

  for (;;) {
    const current = await session.status();
    if (terminalStatuses.has(current.status)) {
      break;
    }

    if (current.status === "awaiting_human") {
      const { data: events } = await session.events();
      const hitl = parseHitlPrompt(events);
      if (hitl && !answeredCorrelations.has(hitl.correlationId)) {
        const parsed = parseCheckoutApprovalPrompt(hitl.question);
        let response: string;

        switch (parsed.kind) {
          case "ordinary": {
            const humanInput = await askHumanClarification(hitl.question);
            if (humanInput.length === 0 || humanInput.toLowerCase() === "cancel") {
              approvalGatePassed = false;
              response =
                "Cancelled by human. Do not place any order; cancel checkout and return status cancelled_by_human.";
            } else {
              response =
                `Note: This is NOT order approval. Do not place any order until you reach the final checkout screen and pause with ONLY the raw JSON object ${CHECKOUT_APPROVAL_FORMAT} (no surrounding prose or markdown fences) for explicit human approval. Human response: ${humanInput}`;
            }
            break;
          }
          case "checkout_unverified": {
            approvalGatePassed = false;
            console.error(
              `\nAutomatically declined checkout approval: ${parsed.reason} (cap: $${maxTotalUsd.toFixed(2)} USD).`,
            );
            response =
              `Declined. Final checkout total could not be verified within the $${maxTotalUsd.toFixed(2)} USD spending cap (${parsed.reason}). Do not place the order; cancel checkout and return status cancelled_by_human.`;
            break;
          }
          case "checkout_verified": {
            if (parsed.totalUsd > maxTotalUsd) {
              approvalGatePassed = false;
              console.error(
                `\nAutomatically declined checkout approval: reported total $${parsed.totalUsd.toFixed(2)} USD exceeds MAX_TOTAL_USD ($${maxTotalUsd.toFixed(2)} USD).`,
              );
              response =
                `Declined. Reported final checkout total $${parsed.totalUsd.toFixed(2)} USD exceeds the $${maxTotalUsd.toFixed(2)} USD spending cap. Do not place the order; cancel checkout and return status cancelled_by_human.`;
            } else {
              const approved = await askCheckoutApproval({
                item: parsed.item,
                itemPriceUsd: parsed.itemPriceUsd,
                taxUsd: parsed.taxUsd,
                totalUsd: parsed.totalUsd,
                maxTotalUsd,
              });
              approvalGatePassed = approved;
              response = approved
                ? `Approved. Verified final total $${parsed.totalUsd.toFixed(2)} USD is within the $${maxTotalUsd.toFixed(2)} USD cap. Place the order now and return the receipt JSON.`
                : "Declined. Do not place the order; cancel checkout and return status cancelled_by_human.";
            }
            break;
          }
          default: {
            const _exhaustive: never = parsed;
            void _exhaustive;
            throw new Error("Unhandled HITL prompt kind.");
          }
        }

        answeredCorrelations.add(hitl.correlationId);
        await session.answer({
          correlation_id: hitl.correlationId,
          response,
        });
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 3000));
  }

  const finalSession = await session.get();
  if (finalSession.status !== "completed" && finalSession.status !== "complete") {
    throw new Error(
      `Session ended with ${finalSession.status}${finalSession.error ? `: ${finalSession.error}` : ""}`,
    );
  }

  const recording = await resolveRecordingRef(session);
  const receipt = parsePurchaseReceipt(finalSession.output, approvalGatePassed, recording);
  if (!receipt) {
    throw new Error("Session returned output that did not match output.schema.json.");
  }
  if (receipt.status === "completed") {
    if (!approvalGatePassed) {
      throw new Error("Order reported completed without passing the verified human approval gate.");
    }
    if (receipt.totalUsd > maxTotalUsd) {
      throw new Error(
        `Order reported completed with total $${receipt.totalUsd.toFixed(2)} USD exceeding MAX_TOTAL_USD ($${maxTotalUsd.toFixed(2)} USD).`,
      );
    }
  }

  console.log(JSON.stringify(receipt, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
