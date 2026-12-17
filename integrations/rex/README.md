# Rex phone panes

Live, interactive Android and iOS phone panes inside Superlogical Rex on macOS.

https://github.com/user-attachments/assets/47fee0be-ae82-4ff0-8358-652454ab6e77

Rex phone panes ship under the MIT License with zero external npm dependencies. A thin Swift overlay, `RexPhone.app`, tracks Rex splits, tabs, zooms, and floating layers. A local Node bridge handles phone discovery, frame streaming, and input dispatch.

## Requirements

- macOS 14 or later with Xcode Command Line Tools (`swiftc`)
- Superlogical Rex
- Node.js 22 or later
- `jq`, installed with `brew install jq`
- Android `adb`, optional, for local Android phones and emulators
- `ffmpeg`, optional, installed with `brew install ffmpeg`, and the Lusor iPhone runner for local iPhone video streaming

## Install

```bash
cd integrations/rex
./install.sh
```

`install.sh` builds `RexPhone.app` into `~/Applications`, links `rexphone` into `~/.local/bin`, links the agent skill into `~/.agents/skills/rexphone`, copies the Lua module to `~/.config/rex/rexphone/init.lua`, adds `require("rexphone").setup{}` to `~/.config/rex/init.lua`, verifies the config with `rex config check`, and runs `rexphone doctor`.

Open Rex's Command Palette (`Shift-Cmd-P` by default) and choose `Open Phone Pane`.

## Connect a phone

All connection paths work:

- **Android over USB.** Enable USB debugging and plug in the phone.
- **Android over Wi-Fi.** Pair or connect with `adb connect <host>:<port>` or Android Wireless Debugging.
- **Android Emulator.** Start any AVD. The bridge streams frames over the emulator's local gRPC endpoint and falls back to `adb exec-out screencap`.
- **iPhone over USB.** Start the Lusor iPhone runner and forward port 8100 with `iproxy 8100 8100`. Forward `iproxy 9302 9302`, or `9300` while a ReplayKit Broadcast runs, for H.264 video streaming.
- **iPhone over an isolated tunnel.** Reach a remote iPhone runner through an encrypted CoreDevice tunnel or an SSH loopback forward, then export `LUSOR_WDA_URL` or pass `--wda-url`. Raw shared Wi-Fi LAN binds are refused because the runner carries no viewer auth.
- **iOS Simulator.** Start the Lusor iPhone runner in Simulator on `http://127.0.0.1:8100`.
- **Paired remote phones and Lusor Cloud Phones.** Export `LUSOR_API_KEY` from [Lusor API keys](https://app.lusor.ai/settings/api-keys?utm_source=rex&utm_medium=integration&utm_campaign=lusor-phones), or provision a phone at [Lusor Phones](https://app.lusor.ai/phones?utm_source=rex&utm_medium=integration&utm_campaign=lusor-phones). You can also open any cloud task `liveViewUrl` directly with `--url`.

## Usage

```bash
# List local Android, local iPhone, paired, and Lusor Cloud phones
rexphone devices
rexphone devices --json

# Open the first ready phone beside the current Rex pane
rexphone open

# Open a specific phone or iPhone tunnel URL without stealing focus
rexphone open --device adb:emulator-5554 --reuse --focus=false
rexphone open --wda-url http://127.0.0.1:8100 --split=right --ratio 35

# Watch a Lusor Cloud liveViewUrl in a reusable side pane
rexphone open --url "https://app.lusor.ai/live/example" --reuse=agent --focus=false

# Manage open panes
rexphone ls
rexphone focus
rexphone screenshot ./phone.png
rexphone close
rexphone doctor
```

Inside an interactive phone pane:

- Click to tap, hold for 500 ms to long press, drag to swipe, and scroll to swipe.
- Type on the keyboard to send text, or press Enter, Backspace, Tab, Escape, and arrow keys.
- Use the top toolbar for Back, Home, Recents, Screenshot, Reload, and Close.
- Press `Ctrl-Opt-Arrow` or `Ctrl-Opt-\`` to move focus back to Rex.

## Agent skill

`./install.sh` installs the bundled `rexphone` skill at `~/.agents/skills/rexphone`, ready for Pi, Claude Code, Codex, Cursor, and other tools that load Agent Skills. Set `SKILLDIR` to install to a different directory.

You can also install `skills/rexphone/SKILL.md` directly with `npx skills add`, or copy the `skills/rexphone` directory into your agent's skills folder.

## Configuration

Customize RexPhone in `~/.config/rex/init.lua`:

```lua
require("rexphone").setup{
  key = false,
  split = "right",
  ratio = 0.35,
}
```

RexPhone doesn't bind a shortcut by default. To open the picker directly, replace `false` with an unused key combination such as `"ctrl+alt+p"`.

Optional settings live in `~/.rexphone/config.json`:

```json
{
  "port": 18804,
  "rex_bin": "/Applications/Rex.app/Contents/Helpers/Rex Server.rex/Contents/MacOS/rex"
}
```

## Security

- `RexPhone.app` listens only on `127.0.0.1` on default port `18804`, requires a random 32-byte token from `~/.rexphone/token` with mode `0600` in `X-RexPhone-Token`, and rejects browser cross-origin headers (`Origin`, `Sec-Fetch-Site`, `Sec-Fetch-Mode`).
- Each phone bridge listens only on `127.0.0.1` with a per-session random token and runs fixed-verb device commands (`tap`, `swipe`, `type`, `key`, `back`, `home`, `recent`) through `execFile` without shell interpolation.
- Requests to Lusor Cloud go only to `https://api.lusor.ai` or a validated `LUSOR_API_URL` origin with `redirect: "error"` and `User-Agent: lusor-rex/0.1.0`.

## Development

Run the zero-dependency Node test suite and shell syntax checks with Node 22 or later:

```bash
for f in bridge/*.mjs; do node --check "$f"; done && node --test tests/*.test.mjs && for f in bin/rexphone bin/rexphone-pane install.sh uninstall.sh; do bash -n "$f"; done
```

## Uninstall

```bash
./uninstall.sh
```

Pass `--purge` to delete `~/.rexphone` and saved WebKit data as well.

## License

MIT. See [LICENSE](LICENSE).
