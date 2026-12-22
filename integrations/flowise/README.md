# Lusor Custom Tool Nodes for Flowise

Flowise custom credential and structured tool node package for [Lusor](https://lusor.ai). Drive real iPhone and Android apps and extract mobile app data inside Flowise agents and chatflows.

## Package layout

- `credentials/LusorApi.credential.ts`: Flowise `INodeCredential` (`lusorApi`) storing the workspace API key and optional base URL, with credential verification against `GET /v1/me`.
- `nodes/Lusor/client.ts`: Strict HTTP client for `/v1/*` endpoints with URL validation, redirect blocking, secret redaction, and 0-based InteractEngine targeting checks.
- `nodes/Lusor/Lusor.ts`: Flowise `INode` (`lusorTools`) returning structured tools for Flowise agents:
  - `scrape` (`POST /v1/scrape`, `GET /v1/scrape/{id}`)
  - `search` (`POST /v1/search`, `GET /v1/search/{id}`)
  - `crawl` (`POST /v1/crawl`, `GET /v1/crawl/{id}`)
  - `map` (`POST /v1/map`)
  - `interact` (`POST /v1/interact`, `POST /v1/interact/{id}`, `GET /v1/interact/{id}`, `POST /v1/interact/{id}/stop`)
  - `agent` (`POST /v1/agent`, `GET /v1/agent/{id}`, `POST /v1/sessions/{id}/stop`)
  - `list_phones` (`GET /v1/devices`)

## Authentication

Create a **Lusor API** (`lusorApi`) credential in Flowise with a workspace API key from **Settings > API Keys** in the Lusor dashboard. Requests authenticate using the `X-Api-Key` header.

## Interactive targeting

The `interact` tool enforces 0-based InteractEngine addressing:

- Generational snapshot refs from `state`: `{"type": "tap", "ref": "e0", "seq": 1}` and `{"type": "fill", "ref": "e0", "seq": 1, "text": "Wi-Fi"}`.
- 0-based declarative selectors: `{"type": "tap", "text": "Search", "index": 0}` and `{"type": "fill", "selector": {"desc": "Search", "index": 0}, "text": "Wi-Fi"}`.
- Coordinates: `{"type": "tap", "x": 200, "y": 400}`.

Legacy 1-based bare `index` targeting is rejected locally before any network request is sent.

## Security

- Base URL defaults to `https://api.lusor.ai`. Custom base URLs must use `https://`, or `http://` strictly on loopback hosts (`localhost`, `127.0.0.1`, `::1`, `[::1]`).
- Embedded credentials (`@`), query strings (`?`), fragments (`#`), and empty trailing `?` or `#` delimiters are rejected.
- HTTP redirects are disabled (`redirect: "manual"`) so `X-Api-Key` is never forwarded across origins.
- API keys are redacted from errors and omitted from string and JSON serialization.

## Local checks

```bash
tsc --noEmit
bun test test/lusor.test.ts
```

## License

MIT. See [LICENSE](LICENSE).
