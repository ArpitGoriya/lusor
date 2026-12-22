# n8n-nodes-lusor

Official n8n community node for [Lusor](https://lusor.ai), providing real iPhone and Android mobile app data extraction and automation inside n8n workflows and AI Agents.

`n8n-nodes-lusor` ships with zero runtime dependencies, uses n8n's built-in authenticated HTTP helper, and sets `usableAsTool: true` so n8n AI Agent nodes can call Lusor directly as tools.

## Features

- **Scrape**: Open an `app://` screen, `app://clipboard`, `app://notifications`, or mobile HTTPS URL and return Markdown, JSON (with schema), screenshots, or video.
- **Search**: Search TikTok, Instagram, or YouTube inside the real mobile app and collect video results, captions, and transcripts.
- **Crawl**: Walk multiple screens of a mobile app with path include/exclude filters, depth controls, and resumable row handles.
- **Map**: List known `app://` screen addresses for an app synchronously without touching a phone.
- **Interact**: Run multi-turn sessions in `prompt`, `code`, or deterministic `direct` mode using 0-based snapshot refs (`e0..eN` with optional `seq`), 0-based declarative selectors (`{ text | desc | res, index? }`), or coordinates (`{ x, y }`).
- **Agent**: Run autonomous tasks on a real iPhone or Android phone with optional JSON Schema output and credit caps.
- **Device**: List phones in a workspace or fetch a single phone by ID.

## Credentials

Create a **Lusor API** credential in n8n:

1. **API Key**: Create a workspace API key in the Lusor dashboard under **Settings > API Keys**. Requests authenticate with the `X-Api-Key` header.
2. **Base URL**: Defaults to `https://api.lusor.ai`. Must use HTTPS, or loopback HTTP (`http://127.0.0.1` or `http://localhost`) for local testing.

The credential test runs `GET /v1/me` to verify your key.

## Installation

### In n8n

Follow the n8n [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) and install `n8n-nodes-lusor`.

### Local development

```bash
npm install
npm run check
```

Releases publish to npm with provenance through `.github/workflows/publish-n8n.yml` on manual workflow dispatch or `n8n-nodes-lusor@*` tags.

## AI Agent tool usage

The Lusor node enables `usableAsTool: true`. Add an **AI Agent** node in n8n, click **Add Tool**, and select **Lusor**. You can attach multiple Lusor tools with different operations (for example Scrape, Interact, and Agent) to one AI Agent.

## Targeting model for Interact

All interactive targeting uses 0-based addressing:

- **Snapshot refs**: Read the screen with `{ "type": "state" }` (or `page.snapshot()` in code mode), then target elements by `e0..eN` with optional `seq` continuity checks. If the screen changes before a ref tap or fill runs, Lusor returns `stale_ref` along with the fresh screen snapshot.
- **Declarative selectors**: Target by visible `text`, accessibility label `desc`, or resource/test ID `res`, with optional 0-based `index` when multiple elements match.
- **Visual descriptions in code mode**: Use `page.getByDescription("...")` inside `code` turns for unlabeled visual controls.
- **Coordinates**: Target exact `{ "type": "tap", "x": 200, "y": 400 }` points in screen state units.

## Workflow templates

Five importable JSON workflow templates are included in `templates/`:

1. `templates/01-tiktok-instagram-research-to-sheets.json`: Search TikTok and Instagram videos and append normalized rows to Google Sheets.
2. `templates/02-mobile-app-price-monitor-to-slack.json`: Scrape a mobile product screen on an hourly schedule with JSON Schema extraction and alert Slack on price drops.
3. `templates/03-firecrawl-lusor-mobile-enrichment.json`: Combine a Firecrawl web scrape with a Lusor mobile app scrape and screenshot.
4. `templates/04-ai-agent-with-lusor-phone-tools.json`: Wire an n8n AI Agent with Lusor Scrape, Agent, and Interact tools.
5. `templates/05-multi-screen-app-crawl-to-webhook.json`: Map known app screens, crawl multiple pages, compile a Markdown digest, and send it to a webhook.

## License

MIT. See [LICENSE](LICENSE).
