# Claude Agent SDK + Lusor

Connects the Claude Agent SDK to Lusor's remote MCP server (`https://mcp.lusor.ai/mcp`) alongside an in-process SDK tool backed by `@lusor/sdk`.

## Prerequisites

- Node 20 or later
- A Lusor API key from [app.lusor.ai](https://app.lusor.ai) under **API keys**
- A connected phone under **Phones** (your own paired iPhone or Android phone, or a Lusor Cloud Phone)
- An Anthropic API key (`ANTHROPIC_API_KEY`)

## Run

```bash
npm install
ANTHROPIC_API_KEY="sk-ant-..." LUSOR_API_KEY="lusor_..." npm start
```

Pass a custom prompt as the first argument, or set `LUSOR_DEVICE_ID` to target a specific phone:

```bash
ANTHROPIC_API_KEY="sk-ant-..." LUSOR_API_KEY="lusor_..." npm start -- "Open Settings and report the battery level."
```

## Typecheck

```bash
npm run typecheck
```
