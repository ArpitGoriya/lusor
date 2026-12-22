# Lusor Blocks for Continue Hub

Continue Hub `schema: v1` MCP server block, mobile-agent rules block, and combined `config.yaml` for connecting Continue to Lusor's Streamable HTTP MCP server (`https://mcp.lusor.ai/mcp`).

## Contents

| File | Purpose |
| --- | --- |
| `mcp-block.yaml` | Standalone Continue Hub MCP block (`schema: v1`) for `.continue/mcpServers/lusor.yaml` or `hub.continue.dev`. |
| `rules-block.yaml` | Standalone Continue Hub rules block (`schema: v1`) teaching Continue Agent mode Lusor's 0-based `InteractEngine` workflow. |
| `config.yaml` | Combined `schema: v1` configuration bundling both the Lusor MCP server and mobile-agent rules. |

## Authentication

| Mode | Tools | Configuration |
| --- | --- | --- |
| OAuth sign-in | 19 tools (screen reads, direct actions, `scrape`, `search`, `crawl`, `map`, `interact`, `agent`, phone checks) | Remove the `apiKey` line from the `Lusor` server block and complete OAuth sign-in in your browser when Continue connects. |
| Lusor API key (default in `mcp-block.yaml`) | 26 tools (all 19 OAuth tools plus cloud phone management, catalog app installs, and `/v1` API tools) | Add `LUSOR_API_KEY` as a secret in Continue Hub (or your local environment) so `${{ secrets.LUSOR_API_KEY }}` resolves to a Bearer token at runtime. |

Never commit a literal API key into `mcp-block.yaml` or `config.yaml`.

## Local install in Continue

1. Copy `mcp-block.yaml` to `.continue/mcpServers/lusor.yaml` in your workspace (or merge `config.yaml` into `~/.continue/config.yaml`).
2. Copy `rules-block.yaml` to `.continue/rules/lusor.yaml` (or include its `rules` entry in `config.yaml`).
3. Switch Continue to **Agent** mode (MCP servers are available only in Agent mode) and ask: *"List my Lusor phones."*

## Local CLI option

Continue can also run Lusor's open-source local CLI (`npx lusor-ai`) from the terminal without a Lusor account, connecting to Android phones over Wi-Fi (`adb connect` and Wireless Debugging), USB `adb`, or Android Emulators, and to iPhones through a Mac running WebDriverAgent (`--wda-url`, USB `iproxy`, or iOS Simulators).

## Local schema validation

```bash
python3 -m unittest discover -s tests -v
```

## License

MIT. See [LICENSE](LICENSE).
