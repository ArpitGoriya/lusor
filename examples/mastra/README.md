# Mastra + Lusor

Connects a Mastra `Agent` to Lusor's remote MCP server (`https://mcp.lusor.ai/mcp`) via `@mastra/mcp` alongside a typed `@mastra/core` tool backed by `@lusor/sdk`.

## Prerequisites

- Node 20 or later
- A Lusor API key from [app.lusor.ai](https://app.lusor.ai) under **API keys**
- A connected phone under **Phones** (your own paired iPhone or Android phone, or a Lusor Cloud Phone)
- An OpenAI API key (`OPENAI_API_KEY`) for the default `openai/gpt-4o-mini` model router config

## Run

```bash
npm install
OPENAI_API_KEY="sk-..." LUSOR_API_KEY="lusor_..." npm start
```

Pass a custom task as the first argument, or set `LUSOR_DEVICE_ID` to target a specific phone:

```bash
OPENAI_API_KEY="sk-..." LUSOR_API_KEY="lusor_..." npm start -- "Open Settings and tell me the phone model."
```

## Typecheck

```bash
npm run typecheck
```
