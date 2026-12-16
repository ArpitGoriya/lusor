import { LusorClient, LusorEnvironment, LusorError } from "@lusor/sdk";

export function lusorClient(): LusorClient {
  const apiKey = process.env.LUSOR_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "LUSOR_API_KEY is not set. Create an API key in the Lusor app (open your workspace, then API keys), " +
        "run `export LUSOR_API_KEY=\"your_api_key\"` in the shell that starts pi, then restart pi.",
    );
  }
  return new LusorClient({ apiKey, baseUrl: process.env.LUSOR_API_URL?.trim() || LusorEnvironment.Production });
}

function parseBody(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function sendJson(
  client: LusorClient,
  method: "GET" | "POST",
  path: string,
  body: Record<string, unknown> | undefined,
  signal: AbortSignal | undefined,
): Promise<unknown> {
  const response = await client.fetch(
    path,
    {
      method,
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    },
    { abortSignal: signal, maxRetries: method === "GET" ? 2 : 0 },
  );
  const parsed = parseBody(await response.text());
  if (!response.ok) throw new LusorError({ statusCode: response.status, body: parsed });
  return parsed;
}
