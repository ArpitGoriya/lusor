# Lusor Extension for Zed

Control real iPhone and Android apps and read mobile app data from Zed's Agent Panel through Lusor's remote MCP server at `https://mcp.lusor.ai/mcp`.

## Install

### From Zed Extensions

1. Open the Command Palette in Zed and run `zed: extensions`.
2. Search for **Lusor** and click **Install**.
3. Choose OAuth sign-in (leave settings as `{}`) or enter a Lusor API key in the setup modal.

### Native remote MCP configuration (no extension required)

Zed also supports remote Streamable HTTP MCP servers directly in `settings.json` (`zed: open settings file`):

```json
{
  "context_servers": {
    "lusor": {
      "url": "https://mcp.lusor.ai/mcp"
    }
  }
}
```

For API key Bearer auth with native remote MCP settings, add a `headers` block with your key from `https://app.lusor.ai`.

## Authentication

| Mode | Tools | Configuration |
| --- | --- | --- |
| OAuth sign-in (default) | 19 tools (screen reads, direct actions, `scrape`, `search`, `crawl`, `map`, `interact`, `agent`, phone checks) | Leave `settings` as `{}` and complete browser sign-in on first connection. |
| Lusor API key | 26 tools (all 19 OAuth tools plus cloud phone management, catalog app installs, and `/v1` API tools) | Set `lusor_api_key` in `context_servers.lusor.settings`. |

Example extension settings in `~/.config/zed/settings.json`:

```json
{
  "context_servers": {
    "lusor": {
      "settings": {
        "lusor_api_key": "<your Lusor API key>"
      }
    }
  }
}
```

Keep keys out of repository-committed `.zed/settings.json` files. OAuth sign-in avoids storing a static API key in Zed settings; `mcp-remote` caches OAuth tokens locally in its user config directory.

## Security

- Defaults to `https://mcp.lusor.ai/mcp` over Streamable HTTP (`--transport http-only`).
- Custom `mcp_url` values must use `https://`, or `http://` on loopback hosts (`localhost`, `127.0.0.1`, `[::1]`) for local development. Embedded credentials, query strings, and fragments are rejected.
- When `lusor_api_key` is set, the extension passes the Bearer header to `mcp-remote` through the `LUSOR_AUTH_HEADER` environment variable (`--header Authorization:${LUSOR_AUTH_HEADER}`) so the key does not appear in process arguments.
- `mcp-remote` is pinned to `0.1.38`.

## Local development and testing

Install as a dev extension in Zed with `zed: install dev extension` pointing at `integrations/zed`.

Run compile and unit checks locally:

```bash
cargo check --jobs 2
cargo test --jobs 2
```

## Upstream Zed Extensions registry entry

When registering this extension in `zed-industries/extensions` (`extensions.toml`):

```toml
[lusor]
submodule = "extensions/lusor"
path = "integrations/zed"
version = "0.1.0"
```

## License

MIT. See [LICENSE](LICENSE).
