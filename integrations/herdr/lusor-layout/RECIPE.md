# Lusor

Herdr's main window with your phones docked on the right. Beside your terminals and agents, a column lists every phone Lusor can drive and shows the picked phone's live screen under it: Android phones and iPhones on this computer over USB, Wi-Fi, an Android emulator or the iOS Simulator, and the Lusor Cloud Phones and paired phones in your Lusor workspace. Run a task, a scrape or a crawl on a phone in one click, then tap, swipe and type on its screen.

![Lusor](preview.png)

Full setup and connection steps are at [docs.lusor.ai/connect/herdr](https://docs.lusor.ai/connect/herdr).

## What you see

- Everything in Herdr's `main` layout: the sidebar with spaces and agents, the tab bar with Files and Changes, the panes and the Files and Changes panel.
- On the right of the sheet, after the Files and Changes panel, a `phones` column 380px wide by default, from 300 to 720px, with a 1px `border` divider that turns `accent` on hover. Top to bottom:
  - The `lusor-phones` block, at least 320px tall: a 24px header with the Lusor mark, `Lusor Phones` and a refresh button, then the phones under `This computer` and `Lusor Cloud`. Each row shows a phone or cloud icon, the name, the platform, the connection and a status badge. The connection is `USB`, `Wi-Fi`, `Emulator`, `Simulator`, `Lusor Cloud Phone` or `Paired phone`. The picked phone gets a card with a task field, `Run`, `Scrape`, `Crawl`, `Browser` on Android, and `Record video` for a phone on this computer. A footer link reads `Add a Lusor Cloud Phone`.
  - The `lusor-phones-screen` block, at least 280px tall, sharing the column's height evenly with the list: the picked phone's name and connection with Back, Home and Recent apps buttons, a `Live View` link and Refresh on a cloud phone, then the phone's screen in a dark bezel, and one line of help under it.
- With no phone on this computer, the list explains every way to connect one: Android over USB, over Wi-Fi with `adb connect` or Wireless debugging, or an emulator; an iPhone over USB with `iproxy 8100 8100`, through an isolated tunnel with `LUSOR_WDA_URL`, or in the iOS Simulator. Without `LUSOR_API_KEY`, the cloud section shows `Get an API key` and `Add a Lusor Cloud Phone`.

## How it behaves

- `Ctrl+Shift+Y` on Linux and Windows, or `Cmd+Shift+Y` on a Mac, hides or shows the phones column. Outside this layout the same key splits the focused pane with Lusor Phones.
- Dragging the column's left edge resizes it, and dragging the line between the list and the screen moves it.
- While the column, its screen block or the Herdr window is hidden, the screen stops streaming and resumes within a second of showing again.
- Everything else is the Lusor Phones mod, described in its own recipe: picking a phone, the `npx lusor-ai` tabs, the live screen of a phone on this computer, the screenshot turns of a cloud phone, and the links to the Lusor app, each tagged `?utm_source=herdr&utm_medium=gallery&utm_campaign=lusor-phones`.

## Built from

- `layouts/lusor.json`: a clone of Herdr 0.1.21's `main`, with `"title": "Lusor"`, `"preview": "layouts/lusor.svg"` and `cloned_from: {name: "main", version: "0.1.21"}`. The `sheet` row gets a fourth child after `panel`:

  ```json
  { "id": "phones", "type": "column", "size": { "px": 380 }, "min": 300, "max": 720,
    "divider": { "width": 1, "color": "border", "hover": "accent", "active": "accent" },
    "padding": [1, 0],
    "children": [
      { "id": "phones-list", "type": "block", "size": { "weight": 1 }, "min": 320,
        "content": { "mod": "lusor-phones" } },
      { "id": "phones-screen", "type": "block", "size": { "weight": 1 }, "min": 280,
        "content": { "mod": "lusor-phones-screen", "props": { "view": "panel" } } } ] }
  ```

- `layouts/lusor.svg`: the settings picture, `main`'s wireframe with the phones column and a phone outline on the right.
- `mods/lusor-phones`, `mods/lusor-phones-screen` and `mods/lusor-phones-frames`: the Lusor Phones mod, byte for byte. Its recipe has the details.
  - `props.view` is `"panel"`, so the screen block keeps its own frame files, and the screen checks `layout()` for the `phones` column and the `phones-screen` block to know when it is hidden.
  - The list hides its `Screen` button because the layout already holds `lusor-phones-screen`.
- `keys.json`: in `layout:lusor`, `ctrl-shift-y` and `cmd-shift-y` run `layout.toggle {id: "phones"}`. In `global`, the same keys run `pane.split {direction: "right", mod: "lusor-phones"}`.
- The shipped mods it uses are `main`'s own: `sheet-side`, `sheet-tabs`, `sheet-pane`, `files` and `changes`.

## Watch out

- Lusor Phones reaches the network and runs programs: `adb`, `curl` to the iPhone runner, `ffmpeg`, `sh`, `env`, `node` and `npx`. Only its Node helper calls the Lusor API, with `User-Agent: lusor-herdr/0.1.0`, and the API key stays in your shell.
- Keep the block ids `phones` and `phones-screen`: the screen looks them up to pause while hidden.
- Keep `"props": { "view": "panel" }` on the screen block. Without it the block takes a `pane-N` slot like a pane and never pauses.
- Install all three mod folders. `lusor-phones-frames` holds the frames, and the screen writes nowhere else.
- `npx lusor-ai` needs the `lusor-ai` package from npm and Node 22.19 or later.

## Done when

- `herdr-app check` passes for the three mods, and `layout.switch {name: "lusor"}` shows the phones column on the right with the list above the screen.
- `Ctrl+Shift+Y`, or `Cmd+Shift+Y` on a Mac, hides and shows the column, and the screen's frame helper exits within 10 seconds of hiding it.
- Picking an Android phone over USB, over Wi-Fi or in an emulator shows its live screen in the column within a few seconds, and a click on the screen taps the phone.
- Picking a Lusor Cloud Phone shows its screenshot, and `Live View` opens it in the browser.
- With no phone and no API key, the column shows every way to connect a phone, `Get an API key` and `Add a Lusor Cloud Phone`, and both links carry `utm_source=herdr&utm_medium=gallery&utm_campaign=lusor-phones`.
