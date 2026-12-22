import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";
import Lusor from "@lusor/sdk";
import { z } from "zod";

const lusorApiKey = process.env.LUSOR_API_KEY?.trim();
if (!lusorApiKey) {
  throw new Error("Set LUSOR_API_KEY to an API key from the Lusor dashboard (API keys).");
}

if (!process.env.ANTHROPIC_API_KEY?.trim()) {
  throw new Error("Set ANTHROPIC_API_KEY before running this example.");
}

const lusor = new Lusor({ apiKey: lusorApiKey });
const deviceId = process.env.LUSOR_DEVICE_ID?.trim();

const lusorSdkServer = createSdkMcpServer({
  name: "lusor-sdk",
  version: "1.0.0",
  tools: [
    tool(
      "scrape_app_screen",
      "Read a mobile app screen via @lusor/sdk and return its Markdown text.",
      {
        url: z.string().min(1).describe("App address such as app://settings/general/about"),
        maxScreens: z.number().int().min(1).max(50).optional(),
      },
      async ({ url, maxScreens }) => {
        const doc = await lusor.scrape(url, {
          formats: ["markdown"],
          ...(deviceId ? { device: deviceId } : {}),
          ...(typeof maxScreens === "number" ? { maxScreens } : {}),
        });
        return {
          content: [{ type: "text", text: doc.markdown ?? JSON.stringify(doc) }],
        };
      },
    ),
  ],
});

const prompt =
  process.argv[2]?.trim() ||
  "Use Lusor MCP to check the connected phones, then read app://settings/general/about and report the software version.";

for await (const message of query({
  prompt,
  options: {
    mcpServers: {
      lusor: {
        type: "http",
        url: "https://mcp.lusor.ai/mcp",
        headers: {
          Authorization: `Bearer ${lusorApiKey}`,
        },
      },
      "lusor-sdk": lusorSdkServer,
    },
    allowedTools: ["mcp__lusor__*", "mcp__lusor-sdk__*"],
    maxTurns: 10,
  },
})) {
  if (message.type === "result") {
    if (message.subtype === "success") {
      console.log(message.result);
    } else {
      throw new Error(`Claude Agent SDK run ended with subtype: ${message.subtype}`);
    }
  }
}
