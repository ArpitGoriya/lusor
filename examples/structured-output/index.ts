import Lusor from "@lusor/sdk";

interface PhoneInfo {
  model: string;
  softwareVersion: string;
  batteryPercent: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePhoneInfo(value: unknown): PhoneInfo | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.model !== "string" ||
    value.model.length === 0 ||
    typeof value.softwareVersion !== "string" ||
    value.softwareVersion.length === 0 ||
    typeof value.batteryPercent !== "number" ||
    !Number.isInteger(value.batteryPercent) ||
    value.batteryPercent < 0 ||
    value.batteryPercent > 100
  ) {
    return null;
  }
  return {
    model: value.model,
    softwareVersion: value.softwareVersion,
    batteryPercent: value.batteryPercent,
  };
}

const apiKey = process.env.LUSOR_API_KEY?.trim();
if (!apiKey) {
  throw new Error("Set LUSOR_API_KEY to an API key from the Lusor app (API keys).");
}

const lusor = new Lusor({ apiKey });

const schema: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  properties: {
    model: { type: "string", description: "The phone's model name, as shown in Settings." },
    softwareVersion: { type: "string", description: "The Android or iOS version number." },
    batteryPercent: { type: "integer", minimum: 0, maximum: 100, description: "Battery level, 0 to 100." },
  },
  required: ["model", "softwareVersion", "batteryPercent"],
};

const phones = await lusor.devices.list();
const deviceId = process.env.LUSOR_DEVICE_ID?.trim();
const phone = deviceId ? phones.find((p) => p.id === deviceId) : phones.find((p) => p.connected);
if (!phone) {
  throw new Error(
    deviceId
      ? `Phone ${deviceId} not found in this workspace.`
      : "No connected phone. Add one in the Lusor app under Phones.",
  );
}

const task = await lusor.agent({
  prompt: "Open Settings and find this phone's model name, software version, and battery level.",
  device: phone.id,
  schema,
});

if (task.status !== "completed") {
  throw new Error(`Run ended ${task.status}${task.error ? `: ${task.error}` : ""}`);
}

const info = parsePhoneInfo(task.data);
if (!info) {
  throw new Error("Agent returned data that did not match the requested schema.");
}

console.log(JSON.stringify(info, null, 2));
console.log(
  `Model ${info.model}, software version ${info.softwareVersion}, battery ${info.batteryPercent}%.`,
);
