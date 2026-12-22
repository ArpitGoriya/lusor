import Lusor from "@lusor/sdk";
import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { MCPClient } from "@mastra/mcp";
import { z } from "zod";

const lusorApiKey = process.env.LUSOR_API_KEY?.trim();
if (!lusorApiKey) {
  throw new Error("Set LUSOR_API_KEY to an API key from the Lusor dashboard (API keys).");
}

if (!process.env.OPENAI_API_KEY?.trim()) {
  throw new Error("Set OPENAI_API_KEY before running this example.");
}

const lusor = new Lusor({ apiKey: lusorApiKey });
const deviceId = process.env.LUSOR_DEVICE_ID?.trim();

const scrapeAppScreenTool = createTool({
  id: "lusor-sdk-scrape",
  description: "Read a mobile app screen via @lusor/sdk and return its Markdown text.",
  inputSchema: z.object({
    url: z.string().min(1).describe("App address such as app://settings/general/about"),
    maxScreens: z.number().int().min(1).max(50).optional(),
  }),
  outputSchema: z.object({
    url: z.string(),
    markdown: z.string().nullable(),
  }),
  execute: async (input) => {
    const doc = await lusor.scrape(input.url, {
      formats: ["markdown"],
      ...(deviceId ? { device: deviceId } : {}),
      ...(typeof input.maxScreens === "number" ? { maxScreens: input.maxScreens } : {}),
    });
    return {
      url: doc.metadata?.url ?? input.url,
      markdown: doc.markdown ?? null,
    };
  },
});

const mcpClient = new MCPClient({
  id: "lusor-mcp-client",
  servers: {
    lusor: {
      url: new URL("https://mcp.lusor.ai/mcp"),
      requestInit: {
        headers: {
          Authorization: `Bearer ${lusorApiKey}`,
        },
      },
    },
  },
});

const prompt =
  process.argv[2]?.trim() ||
  "List connected phones with Lusor MCP, then read app://settings/general/about and report the software version.";

try {
  const mcpTools = await mcpClient.listTools();

  const agent = new Agent({
    id: "lusor-mobile-agent",
    name: "Lusor Mobile Agent",
    instructions:
      "You control real iPhone and Android phones through Lusor MCP tools and the lusor-sdk-scrape tool. Return concise, verified answers.",
    model: "openai/gpt-4o-mini",
    tools: {
      ...mcpTools,
      scrapeAppScreenTool,
    },
  });

  const response = await agent.generate(prompt);
  console.log(response.text);
} finally {
  await mcpClient.disconnect();
}
