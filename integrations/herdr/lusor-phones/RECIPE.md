# Lusor Phones

Every phone Lusor can drive, in a Herdr pane beside your code. The list shows the Android phones and iPhones on this computer, over USB, Wi-Fi, an Android emulator or the iOS Simulator, and the Lusor Cloud Phones and paired phones in your Lusor workspace. Pick one to run `npx lusor-ai run`, `scrape`, `crawl` or `browser` on it in a new tab, and open its live screen to tap, swipe and type on it.

![Lusor Phones](preview.png)

Full setup and connection steps are at [docs.lusor.ai/connect/herdr](https://docs.lusor.ai/connect/herdr).

## What you see

- The `lusor-phones` pane, top to bottom, with 12px padding and 10px gaps:
  - A 24px header: the 14px Lusor mark, `Lusor Phones` in 13px semibold, and a 24px refresh button with a 14px `refresh` icon. The icon spins while a scan runs.
  - Two sections, each under an 11px `dim` heading, in a scrolling list:
    - `This computer`: one row per phone that adb or the Lusor iPhone runner reports.
    - `Lusor Cloud`: one row per phone in the Lusor workspace of your API key.
  - Each row is 6px by 8px padding with a 6px radius: a 15px `phone` or `cloud` icon in `muted`, the 13px name, an 11px `dim` line with the platform, the connection and the serial, address or id, and a status badge on the right. The badge is a 7px dot and 11px text: `ansi2` green for `Ready` or `Online`, `dim` for `Offline`, `blocked` for anything else, such as `Allow debugging on the phone`. The picked row has the `selected` background. Other rows show `hover` under the pointer.
  - The connection is one of `USB`, `Wi-Fi`, `Emulator`, `Simulator`, `Lusor Cloud Phone` or `Paired phone`.
  - With a phone picked, a card with an 8px radius, `surface` background and `border` line: the phone's name and badge, then a 32px task field with the placeholder `A task, or an app:// address`, then the buttons `Run` in solid, `Scrape`, `Crawl` and, on Android, `Browser`, then a `Record video` checkbox on the left and a `Screen` button on the right. A cloud phone shows `Runs on Lusor Cloud with your API key` in place of the checkbox. A phone that isn't ready shows `This phone can take tasks once it shows as ready.` instead of the field and buttons.
  - A footer link, `Add a Lusor Cloud Phone`, with an 11px `external` icon.
- When no phone is on this computer, the first section says how to connect one:
  - Android: connect it over USB, pair it over Wi-Fi with `adb connect` or Wireless debugging, or start an Android emulator.
  - iPhone: start the Lusor runner on the iPhone or in the iOS Simulator. Over USB, forward it with `iproxy 8100 8100`. Through an isolated tunnel, set `LUSOR_WDA_URL` to the tunnel address.
  - Without adb, it adds that Android phones need Android platform-tools.
- When `LUSOR_API_KEY` isn't set, the cloud section says so and shows two buttons: `Get an API key` and `Add a Lusor Cloud Phone`. When the key is refused, it shows the reason and `Get an API key`.
- The `lusor-phones-screen` pane, top to bottom, with 12px padding:
  - A 40px header: an 8px status dot, the phone's name in 13px and its platform and connection in 11px `dim`, then 26px icon buttons: Back, Home and Recent apps. The dot is `ansi2` while the picture is live, `blocked` on an error and `dim` otherwise. On an iPhone, Recent apps is the app switcher, and a cloud iPhone has no such button. A cloud phone adds a `Live View` link with an `external` icon and a Refresh button.
  - The phone, centered: a `#1c1c1e` bezel with a 1px `#3a3a3c` line and 8px padding, around the screen at the phone's own aspect ratio. Its corners are 8% of the screen's width.
  - Without a picture, the screen is black with one centered 12px line: `Pick a phone in Lusor Phones to see its screen here.` with an `Add a Lusor Cloud Phone` link under it, `Connecting to Pixel 9…`, `Taking a screenshot of Lusor Cloud Phone…`, the phone's state when it isn't ready, or an error.
  - An 11px line at the bottom: `Click to tap, drag to swipe, type to send text.` on this computer, `Click, drag or type. The screen refreshes after each.` on a cloud phone, or the last error in `blocked`.

## How it behaves

- The local scan runs every 4 seconds while the window is visible: `adb devices -l` and the runner's `/status` at `http://127.0.0.1:8100` and at `LUSOR_WDA_URL` when it is set. The cloud scan runs at start, every 60 seconds and on Refresh.
- Android rows: a serial like `emulator-5554` is `Emulator`, a serial with a port or an `_adb-tls-` name is `Wi-Fi`, anything else is `USB`. The name comes from the `model:` field.
- iPhone rows: the runner's `/status` says whether it is the iOS Simulator. A runner on `127.0.0.1` or `localhost` is `USB`, since `iproxy` forwards it there, and a non-loopback tunnel address is `Wi-Fi`.
- Cloud rows: a `cloud_managed` phone is a `Lusor Cloud Phone`, any other is a `Paired phone`, and `connected` decides `Online` or `Offline`.
- Clicking a row picks the phone everywhere: the pick is shared state, so every Lusor Phones pane and screen follows it.
- `Run` opens a `Lusor run` tab that executes `npx --yes lusor-ai run "<task>"`. `Scrape` and `Crawl` take an `app://` address, and `Browser` needs no text. Enter in the field runs `Run`. Each tab gets `--device <serial>` for Android, `--wda-url <url>` for an iPhone or `--cloud --device <id>` for a cloud phone. A cloud tab starts as `env LUSOR_USER_AGENT=lusor-herdr/0.1.0 npx --yes lusor-ai …`, so the CLI sends that `User-Agent` too. `--record` is added while `Record video` is ticked, for a phone on this computer only, and never to `Browser`. The CLI saves `recording.mp4` and `steps.json` under `./lusor-artifacts` and uploads nothing. A task can't start with a dash, and a wrong address shows a short line in `blocked` under the buttons.
- `Screen` splits the pane to the right with `lusor-phones-screen`. It is hidden when the layout already has that pane.
- The screen of a phone on this computer streams at up to 30 frames a second. On the screen, a click is a tap and a press of half a second or more is a long press. A drag is a swipe that lasts as long as the drag did, from 120 ms to 2 seconds. The scroll wheel is one swipe per pause. Typed text goes as one `type` after a 400 ms pause, and Enter, Backspace, Tab, Escape and the arrow keys go as keys. Keys with Ctrl or Cmd pass through to Herdr. The screen takes keys once it has been clicked.
- A cloud phone shows a screenshot, not a stream. Picking one takes a screenshot. Each tap, swipe, text or key runs on the phone, waits 600 ms and takes a new screenshot. Refresh takes one on demand. Nothing polls.
- The cloud screen keeps one Lusor task per picked phone and sends every turn to it. A task holds no phone between turns, so a `Run` on the same phone isn't blocked by it. Switching to another phone and back starts a new task, and so does a task the API no longer knows.
- `Live View` opens the task's Live View in your browser, with the same `utm_` tags added to an `https://app.lusor.ai` address, or `https://app.lusor.ai/phones?utm_source=herdr&utm_medium=gallery&utm_campaign=lusor-phones` before there is a task.
- `Get an API key` opens `https://app.lusor.ai/settings/api-keys?utm_source=herdr&utm_medium=gallery&utm_campaign=lusor-phones`. Every `Add a Lusor Cloud Phone` opens `https://app.lusor.ai/phones?utm_source=herdr&utm_medium=gallery&utm_campaign=lusor-phones`.
- The screen stops streaming while the Herdr window is hidden, or, in the Lusor layout, while the phones column or its screen block is hidden.
- `Ctrl+Shift+Y` on Linux and Windows, or `Cmd+Shift+Y` on a Mac, splits the focused pane with Lusor Phones. Both are also in the command palette as `Lusor Phones` and `Lusor Phones: screen`.

## Built from

- `mods/lusor-phones`, with `"place": "none"` and a palette entry for `pane.split {direction: "right", mod: "lusor-phones"}`:
  - `main.js`: the list, the scans, the card and the launches. It calls `exec`, `run("tab.new", {name, argv})`, `run("pane.split", …)`, `shared` and `setShared` on `lusor-phones.selected`, `layout`, `window`, `checking` and `cx.open_url`.
  - `phones.js`: the links, the adb search script, the row parsers and the argv for each action.
  - `lusor.mjs`: the Lusor API helper, run with Node 22 or later through the person's login shell so it sees their `LUSOR_API_KEY`. `devices` lists `GET /v1/devices`. `turn <device> <task or -> <actions> <frame file>` sends direct actions with `POST /v1/interact` or `POST /v1/interact/{id}`, polls `GET /v1/interact/{id}` for up to 55 seconds and writes the last screenshot to the frame file. It prints one JSON line.
  - `icons/`: `lusor`, `phone`, `cloud`, `refresh`, `check`, `external`.
- `mods/lusor-phones-screen`, with `"place": "none"`, `"focusable": true` and a palette entry for its own split:
  - `main.js`: the view, the frame ring, the gestures and the cloud turns. A pane opened by the Lusor layout passes `props: {view: "panel"}`. Any other pane claims the lowest free `pane-N` from a set on `globalThis` and frees it on `close()`.
  - `device.js`: the Android and iPhone input, the screen size reads and the helper launchers.
  - `stream.mjs`: the frame helper for a phone on this computer, run with Node in the background through the login shell. It listens on `127.0.0.1` only, on a port from 47100 to 47899 picked from a hash of the phone, and answers a viewer only after the line `LUSOR-FRAMES <key>`, where the key comes from the `LUSOR_FRAMES_KEY` environment variable. Frames are a 4-byte big-endian length and a PNG. An emulator streams from its own `EmulatorController/streamScreenshot` over gRPC at 720px wide. A phone over adb repeats `adb exec-out screencap -p`. An iPhone streams the runner's H.264 video, which `ffmpeg` turns into PNGs at most 720px wide. When a ReplayKit Broadcast is already running, the helper only reads its video on port 9300, or `LUSOR_WDA_VIDEO_PORT`. Otherwise it reads the runner's silent screenshot stream on port 9302, or `LUSOR_WDA_SCREENSHOT_VIDEO_PORT`. It joins a stream another client already runs, or starts one at 15 frames a second, and on exit it stops only a stream it started. Without `ffmpeg`, a reachable video port or a first frame within 5 seconds, or when the video stalls, it repeats the runner's `/vision/screenshot` instead. It exits 5 seconds after its last viewer leaves, or 20 seconds after start with none.
  - `icons/`: `back`, `home`, `recent`, `refresh`, `external`.
- `mods/lusor-phones-frames`: an empty mod. `main.js` renders a `div()`. Its folder holds the frames, `<view>-<n>.png` for n from 0 to 11.
- Android input is `adb -s <serial> shell input tap|swipe|text|keyevent`, with text escaped as Lusor's own adb driver escapes it. The screen size comes from `wm size`, with an override size first.
- iPhone input is `curl` to the runner: `/gestures/tap`, `/gestures/swipe`, `/inputs/type` and `/inputs/key`. Points come from `POST /state`, `device_context.screen_bounds`.
- Cloud input is the Lusor API's direct actions: `tap`, `swipe`, `type`, `key`, `back`, `home`, `recent`, `wait`, `state` and `screenshot`.
- `keys.json`: `ctrl-shift-y` and `cmd-shift-y` in `global` run `pane.split {direction: "right", mod: "lusor-phones"}`.

## Watch out

- This mod reaches the network and runs programs. It runs `adb`, `curl` to the iPhone runner, `ffmpeg`, `sh`, `env`, `node` and `npx`. Only `lusor.mjs` calls the Lusor API, at `https://api.lusor.ai` or at `LUSOR_API_URL`, which must be an `https://` origin, or `http://` on this computer. It sends the key only to that origin, follows no redirect, and sends `User-Agent: lusor-herdr/0.1.0` on every call. The key never enters Herdr: the helper reads it from your shell.
- Frames must live in another mod's folder, so they go to `mods/lusor-phones-frames`. A write inside a mod's own folder reloads that mod.
- A changed image shows about 175 ms later and is blank in between. So frames rotate through 12 files stacked as images, and each moves to the top 200 ms after its write. Don't use a new file per frame: Herdr never evicts a loaded image.
- `on_size_change` reports window pixels. Divide by `settings().zoom` before sizing the screen, or the phone overflows its pane at any zoom but 100%.
- Each view needs its own frame files, or two views overwrite each other's picture. A mod pane can't learn its own id, so panes reuse `pane-N` slots.
- Herdr's own `PATH` can find the wrong `node`. The helpers start through `$SHELL -lic`, with cases for fish, the sh family and any other shell.
- `npx lusor-ai` needs the `lusor-ai` package from npm. `Browser` works on Android only. `--record` works on this computer only, and Lusor Cloud refuses it.
- The iPhone runner and its media streams carry no viewer authentication and bind only to `127.0.0.1` or a point-to-point tunnel interface, never a shared Wi-Fi LAN address. Reach a remote runner through an isolated tunnel such as SSH port forwarding or an encrypted CoreDevice tunnel, then set `LUSOR_WDA_URL` to that tunnel address.
- Over USB, the iPhone's live video needs its own forward: `iproxy 9302 9302`, and `iproxy 9300 9300` while a Broadcast runs. Without it the screen shows screenshots instead of video.
- `adb shell input text` takes ASCII reliably. Other characters depend on the phone's keyboard.
- A cloud iPhone takes only the Enter key and has no Recent apps button.
- Mods have no `setTimeout`. Wait with `cx.timer.after`.

## Done when

- `herdr-app check` passes for `mods/lusor-phones`, `mods/lusor-phones-screen` and `mods/lusor-phones-frames`.
- With an Android phone on USB, one over Wi-Fi and an emulator, each shows a row with the right connection, and an unauthorized phone shows `Allow debugging on the phone`.
- With the iPhone runner forwarded by `iproxy 8100 8100`, an iPhone row shows `USB`. With `LUSOR_WDA_URL` set to a non-loopback tunnel address, it shows `Wi-Fi`. A Simulator shows `Simulator`.
- With `LUSOR_API_KEY` set, the Lusor Cloud Phones and paired phones of the workspace show under `Lusor Cloud`. Without it, the section shows `Get an API key` and `Add a Lusor Cloud Phone`, and both open the Lusor app with the `utm_source=herdr&utm_medium=gallery&utm_campaign=lusor-phones` query.
- `Run` with a task opens a `Lusor run` tab with `npx --yes lusor-ai run "<task>" --device <serial> --record` for an Android phone on this computer.
- `Screen` shows a live picture within a few seconds. A click on a list item opens it on the phone, and a drag scrolls it.
- On a cloud phone, a tap shows the new screen within a few seconds, and `Live View` opens the task's Live View.
- A frame helper exits within 10 seconds of its last screen pane closing.
