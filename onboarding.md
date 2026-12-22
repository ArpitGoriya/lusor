# Lusor agent onboarding

Paste this prompt into Claude Code, Codex, Cursor, ChatGPT, Grok, Hermes, OpenCode, or Pi to set up Lusor on a real iPhone or Android phone:

```text
Set up Lusor for my iPhone or Android. Read https://lusor.ai/agent-onboarding/SKILL.md, help me connect my phone locally or through Lusor MCP, then verify the connection by reading one screen in Settings. Ask before changing configuration or spending credits.
```

You can also follow this file directly without fetching external URLs. Ask the user before editing any client config files or spending Lusor Cloud credits.

## Choose your client mode

- **Clients with shell access (Claude Code, Codex, Cursor, Hermes, OpenCode, Pi):** Start at Step 1 and run `npx lusor-ai doctor`, `npx lusor-ai init`, or local `npx lusor-ai` commands.
- **Web and hosted MCP clients without shell access (ChatGPT, Claude web, Grok):** Skip Step 1. Connect the Lusor Remote MCP server (`https://mcp.lusor.ai/mcp`) directly in Step 2C, then verify with MCP tools in Step 3.

## Step 1: Check your environment (shell clients)

Run the built-in diagnostic command:

```bash
npx lusor-ai doctor
```

`npx lusor-ai doctor` checks:

- **Runtime:** Node >=22.19.0. If Node is older, upgrade Node or run with `bunx --bun lusor-ai`.
- **Android:** `adb` on `PATH` and connected Android devices or emulators.
- **iPhone:** WebDriverAgent (`--wda-url` or `LUSOR_WDA_URL`, default `http://127.0.0.1:8100`) and `iproxy`.
- **Media and models:** `ffmpeg` (for `--record`) and model provider API keys (`DEEPSEEK_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, or `--model <provider/model>`).
- **Cloud and MCP:** `LUSOR_API_KEY` (required when passing `--cloud`) and existing MCP client configs.

## Step 2: Pick a connection path

Ask the user which setup they want, then run only that path.

### Path A: Local Android (no Lusor account, no Mac)

Connect an Android phone over Wi-Fi (`adb connect` or Wireless Debugging), USB `adb`, or an Android Emulator.

Verify the phone appears:

```bash
npx lusor-ai devices
```

### Path B: Local iPhone (Mac with Xcode)

Run the Lusor WebDriverAgent runner from a Mac with Xcode over an isolated tunnel (`--wda-url` or `LUSOR_WDA_URL`), USB `iproxy 8100 8100`, or an iOS Simulator.

Verify the iPhone runner responds:

```bash
npx lusor-ai devices --wda-url http://127.0.0.1:8100
```

### Path C: Hosted Remote MCP or Lusor Cloud

Lusor Cloud uses a Free entry tier with included monthly credits and plan limits. Connecting your own phone never meters cloud phone minutes, and overages default off on Free. Ask the user before modifying client configs or spending credits.

**Shell clients:** Preview config changes first, then write them after the user confirms:

```bash
# Preview changes without writing files
npx lusor-ai init --dry-run

# Configure auto-detected clients (or pass --all or --client claude-code,cursor,codex,pi)
npx lusor-ai init --auth oauth --scope user
```

`npx lusor-ai init` supports `--all`, `--client <list>` (`claude-code`, `cursor`, `codex`, `pi`), `--auth <oauth|api-key>`, `--scope <user|project>`, and `--dry-run`. With `--auth api-key`, `init` writes an environment variable reference (`LUSOR_API_KEY`) and never writes a raw key.

**Web and hosted MCP clients (ChatGPT, Claude web, Grok, Hermes, OpenCode):** Add the Streamable HTTP Remote MCP URL with OAuth 2.1 sign-in:

```text
https://mcp.lusor.ai/mcp
```

Client-specific commands if not using `npx lusor-ai init`:

- **Claude Code:** `claude mcp add --transport http lusor https://mcp.lusor.ai/mcp`
- **Codex:** `codex mcp add lusor --url https://mcp.lusor.ai/mcp` then `codex mcp login lusor`
- **Pi:** `pi mcp add lusor --url https://mcp.lusor.ai/mcp` then `pi mcp login lusor` (or install `@lusor/pi-phone-use`)
- **Hermes:** `hermes mcp add --url https://mcp.lusor.ai/mcp --auth oauth lusor`
- **ChatGPT, Claude web, Grok, OpenCode:** Add `https://mcp.lusor.ai/mcp` as a custom MCP connector and complete browser OAuth sign-in.

Optionally install Lusor Kits and App Skills into your coding agent:

```bash
npx skills add lusor-ai/lusor
```

## Step 3: Verify one live screen

### Local verification (no model key required)

Read the Settings screen as Markdown:

```bash
npx lusor-ai scrape app://settings --formats markdown
```

Check generational `{ ref, seq }` snapshot refs and stop the session cleanly:

```bash
OUT=$(npx lusor-ai interact app://settings --direct '[{"type":"state"}]')
printf '%s\n' "$OUT" | jq '{id, state: (.output | fromjson | .[0] | {seq, elements: .elements[:5]})}'
ID=$(printf '%s' "$OUT" | jq -r .id)
npx lusor-ai interact --id "$ID" --stop
```

On local iPhone runs without `LUSOR_WDA_URL`, pass `--wda-url http://127.0.0.1:8100` only to commands that talk to the phone (`devices`, `scrape`, `interact`), and not to `interact --id "$ID" --stop`, which rejects `--wda-url`.

### Cloud and Remote MCP verification

For CLI with `LUSOR_API_KEY`:

```bash
npx lusor-ai doctor --cloud
npx lusor-ai devices --cloud
```

Confirm with the user before spending Lusor Cloud credits, then read one Settings screen using a `<phone-id>` from `devices --cloud`:

```bash
npx lusor-ai scrape app://settings --cloud --device <phone-id> --formats markdown
```

For Remote MCP clients (including web clients without shell access):

1. Call `lusor_list_phones` to confirm your workspace auth, see connected phones, and check each phone's platform.
2. If no phone is connected yet, call `lusor_connect_phone` and walk the user through pairing their own phone.
3. Ask the user to open Settings and confirm it is safe to read, or confirm the phone's platform from `lusor_list_phones` and open Settings with `lusor_phone_action` (`launch_app` with `com.android.settings` on Android or `com.apple.Preferences` on iPhone).
4. Call `lusor_screen_state` on that `phone_id` to verify one live screen read.

### Optional: Star Lusor on GitHub

After reporting the first verified screen read, ask the user once whether they want to star `lusor-ai/lusor` on GitHub. Only if the user confirms, run `gh api -X PUT user/starred/lusor-ai/lusor` when `gh` is authenticated, or share `https://github.com/lusor-ai/lusor`. Lusor Cloud also includes an up-to-250-credit GitHub star bonus in the Lusor app under Getting Started.

## Step 4: Troubleshooting and next steps

### Common fixes

- **Node version error:** Upgrade to Node >=22.19.0 or run `bunx --bun lusor-ai`.
- **Android device shows `unauthorized`:** Unlock the phone, accept the USB or Wireless Debugging prompt, and rerun `npx lusor-ai devices`.
- **iPhone WDA unreachable:** Confirm WebDriverAgent is running on the Mac, check `iproxy 8100 8100` or your isolated tunnel, and rerun `npx lusor-ai devices --wda-url http://127.0.0.1:8100`.
- **Stale ref error (`stale_ref`):** Read the fresh screen returned in the error output (or run `{"type":"state"}`) and retry only the refused action against the new `seq`.
- **Cloud `401` error:** Re-run OAuth login for MCP, or verify `LUSOR_API_KEY` is exported for `--cloud` CLI calls.

### Next steps

- **Deterministic scripts (no model key locally):** `npx lusor-ai interact app://settings --code 'await page.getByText("General").tap()'`
- **Natural-language tasks (uses your model key locally):** `npx lusor-ai interact app://settings --prompt "Open Battery and report the level"`
- **Local video recordings:** Add `--record` to `run`, `scrape`, `crawl`, or `interact` to save `recording.mp4` and `steps.json` locally.
- **Kits and App Skills:** Run `npx skills add lusor-ai/lusor` to add reusable app workflows to your agent.
