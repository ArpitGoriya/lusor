# OpenAI Agents SDK + Lusor

Connects an OpenAI Agents SDK agent to Lusor over Streamable HTTP MCP (`https://mcp.lusor.ai/mcp`) alongside a typed `@lusor/sdk` scrape tool.

## Prerequisites

- Node 20 or later
- A Lusor API key from [app.lusor.ai](https://app.lusor.ai) under **API keys**
- A connected phone under **Phones** (your own paired iPhone or Android phone, or a Lusor Cloud Phone)
- An OpenAI API key (`OPENAI_API_KEY`)

## Run

```bash
npm install
OPENAI_API_KEY="sk-..." LUSOR_API_KEY="lusor_..." npm start
```

Pass a custom task as the first argument, or set `LUSOR_DEVICE_ID` to target a specific phone:

```bash
OPENAI_API_KEY="sk-..." LUSOR_API_KEY="lusor_..." npm start -- "Read app://settings/general/about and summarize the device info."
```

## Typecheck

```bash
npm run typecheck
```
