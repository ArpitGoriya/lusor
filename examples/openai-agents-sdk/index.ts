import Lusor from "@lusor/sdk";
import { Agent, MCPServerStreamableHttp, run, tool } from "@openai/agents";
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

const scrapeAppScreenTool = tool({
  name: "lusor_sdk_scrape",
  description: "Read a mobile app screen via @lusor/sdk and return its Markdown text.",
  parameters: z.object({
    url: z.string().min(1).describe("App address such as app://settings/general/about"),
    maxScreens: z.number().int().min(1).max(50).nullable().optional(),
  }),
  execute: async ({ url, maxScreens }) => {
    const doc = await lusor.scrape(url, {
      formats: ["markdown"],
      ...(deviceId ? { device: deviceId } : {}),
      ...(typeof maxScreens === "number" ? { maxScreens } : {}),
    });
    return doc.markdown ?? JSON.stringify(doc);
  },
});

const lusorMcp = new MCPServerStreamableHttp({
  name: "lusor",
  url: "https://mcp.lusor.ai/mcp",
  cacheToolsList: true,
  requestInit: {
    headers: {
      Authorization: `Bearer ${lusorApiKey}`,
    },
  },
});

const prompt =
  process.argv[2]?.trim() ||
  "List connected phones via Lusor MCP, then open Settings and report the phone's software version.";

try {
  await lusorMcp.connect();

  const agent = new Agent({
    name: "Mobile App Assistant",
    instructions:
      "You control real iPhone and Android phones through Lusor MCP tools and the lusor_sdk_scrape tool. Report concise, verified answers.",
    mcpServers: [lusorMcp],
    tools: [scrapeAppScreenTool],
  });

  const result = await run(agent, prompt);
  console.log(result.finalOutput ?? "");
} finally {
  await lusorMcp.close();
}
