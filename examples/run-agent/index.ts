import Lusor from "@lusor/sdk";

const apiKey = process.env.LUSOR_API_KEY?.trim();
if (!apiKey) {
  throw new Error("Set LUSOR_API_KEY to an API key from the Lusor app (API keys).");
}

const lusor = new Lusor({ apiKey });
const prompt =
  process.argv[2]?.trim() ||
  "Open Settings and tell me which software version this phone runs.";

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

console.log(`Phone: ${phone.name ?? phone.id} (${phone.platform ?? "unknown platform"})`);

const task = await lusor.agent({
  prompt,
  device: phone.id,
});

console.log(`Status: ${task.status}`);
if (task.status === "awaiting_human") {
  console.log(
    "The run paused for human input. Answer it in the Lusor app, or start tasks with lusor.startAgent() when you need the session ID for lusor.session(id).answer().",
  );
} else if (task.error) {
  console.log(`Error: ${task.error}`);
} else {
  console.log("Answer:", task.data);
}

if (typeof task.creditsUsed === "number") {
  console.log(`Credits used: ${task.creditsUsed}`);
}
if (task.recordingUrl) {
  console.log(`Recording: ${task.recordingUrl}`);
}
