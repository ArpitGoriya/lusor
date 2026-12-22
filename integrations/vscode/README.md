# Lusor for VS Code and Open VSX

Drive real iPhone and Android apps alongside your code and AI agent chat. This MIT-licensed extension works in VS Code, Cursor, Windsurf, Kiro, and Antigravity.

## Features

- **Interactive Live View panel.** Watch a phone screen inside an editor tab through a ticketed Live View stream, or switch to Direct Control to tap, swipe, send Back, Home, and Recent keys, and enter logins or 2FA codes outside agent chat history.
- **Devices sidebar.** Inspect Cloud iPhones, Cloud Androids, and your own paired iPhones and Android phones (connected wirelessly, over USB, through an isolated tunnel, or paired in Lusor Cloud) with live status badges. Start or resume paused pay-as-you-go Cloud Android phones, pause them when idle, restart phones, copy device IDs, and pick installed `app://` package references.
- **Zero-config Lusor MCP registration.** Automatically registers `https://mcp.lusor.ai/mcp` (`Lusor Mobile MCP`) in editors that support `vscode.lm.registerMcpServerDefinitionProvider`. Without a saved API key, the editor connects with native OAuth 2.1 + PKCE (19 tools). When you save a Lusor API key in editor SecretStorage, the provider attaches `Authorization: Bearer <key>` lazily on server start (26 tools, including cloud phone management).
- **SecretStorage authentication.** API keys stay in the editor's encrypted SecretStorage under `lusor.apiKey`. Keys are never written to `settings.json`, passed into Webview HTML, or printed in logs and error messages.

## Quick start

1. Install the extension from VS Code Marketplace or Open VSX (or install a local `.vsix` package).
2. Open the **Lusor** icon in the Activity Bar.
3. Click **Set API Key** (`Lusor: Set API Key`) and paste a workspace API key created in [app.lusor.ai](https://app.lusor.ai) under **Settings > API Keys**, or skip setting a key if you only need OAuth MCP access.
4. Click any connected phone in the **Devices** sidebar to open **Live View**.

## Commands

| Command | Action |
| --- | --- |
| `Lusor: Set API Key` | Save a workspace API key in editor SecretStorage |
| `Lusor: Clear API Key` | Remove the saved API key from SecretStorage and close active panels |
| `Lusor: Refresh Devices` | Reload Cloud iPhones, Cloud Androids, and own phones |
| `Lusor: Open Live View` | Open the interactive Live View and Direct Control panel for a phone |
| `Lusor: Start / Resume Cloud Phone` | Power on a paused pay-as-you-go Cloud Android phone |
| `Lusor: Pause Cloud Phone` | Pause a running pay-as-you-go Cloud Android phone |
| `Lusor: Restart Phone` | Request a device restart after confirmation |
| `Lusor: Copy Device ID` | Copy a phone's ID to the clipboard |
| `Lusor: Copy Installed App Ref` | List installed apps and copy an `app://<package>` reference |
| `Lusor: Copy MCP Configuration` | Copy OAuth or placeholder API-key MCP JSON for editors without native MCP auto-registration |
| `Lusor: Open Lusor Dashboard` | Open the configured Lusor web dashboard in your browser |

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `lusor.apiBaseUrl` | `https://api.lusor.ai` | Lusor REST API base URL. Accepts `https://` or loopback `http://` only. |
| `lusor.mcpUrl` | `https://mcp.lusor.ai/mcp` | Lusor Streamable HTTP MCP URL. Accepts `https://` or loopback `http://` only. |
| `lusor.webBaseUrl` | `https://app.lusor.ai` | Lusor web app origin for ticketed Live View embeds and dashboard links. |
| `lusor.defaultWorkspaceId` | `""` | Optional default workspace ID. Leave empty to resolve automatically from the API key. |
| `lusor.autoRegisterMcp` | `true` | Automatically register `Lusor Mobile MCP` in editors that support MCP definition providers. |

## Development

```bash
npm install
npm run check
npm run package
```

## License

MIT. See [LICENSE](LICENSE).
