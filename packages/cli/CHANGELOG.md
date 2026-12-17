# Changelog

## [0.1.0]

First release of `lusor-ai` (installs the `lusor` and `lusor-ai` commands).

- `lusor devices`, `lusor run`, `lusor scrape` and `lusor crawl` drive your own phone with your own model key, with no Lusor account. An Android phone connects over `adb`. An iPhone or iOS Simulator connects through the Lusor WebDriverAgent runner: pass `--wda-url <url>` or set `LUSOR_WDA_URL`.
- `--read tree` reads the phone's UI tree and is the default. `--read hybrid` also shows your model screenshots, and `--read screen` shows it screenshots only. `lusor scrape --read hybrid --formats markdown,screenshot` returns a page's text and a screenshot of its first screen.
- `lusor crawl` on an Android phone opens the rows of its start page and reads the pages they open. `--limit` sets the most pages to read, 10 by default, with no maximum, and `--max-depth` caps the depth at 0 to 2.
- `--record` saves a video of the run as `recording.mp4` and its steps as `steps.json` on your computer. On an iPhone the video carries the app's audio when ReplayKit Broadcast sends it; the screenshot stream and saved screenshots are video only. Nothing is uploaded.
- `lusor scrape <app://tiktok|instagram/reels|youtube/shorts> --formats video` watches one video of a feed app on your own phone, and `lusor crawl <address> --formats video` watches up to `--limit` videos, one document each. Your own vision model reads each video's frames and your own Whisper-compatible transcriber its speech. `--max-seconds` sets how long each video is watched and `--prompt` what to ask it. Set `LUSOR_VIDEO_READER_*` and `LUSOR_VIDEO_TRANSCRIBER_*`, or `OPENAI_API_KEY`.
- `lusor interact` works on a screen turn by turn. `--direct` runs phone actions and `--code` runs a `page` script, both with no Lusor account and no model key, and `--prompt` has the agent do the steps. `--id` continues the interact, and a tap or fill by snapshot ref reuses the last screen read. `--formats markdown,screenshot` reads the screen a turn ends on, `--formats video` watches the video on it, and `--stop` ends the interact. Add `--cloud` to run it on Lusor Cloud.
- `lusor browser` prints the Chrome DevTools Protocol address of Chrome on an Android phone for Playwright. Over `adb` it forwards a local port until Ctrl-C, and with `--cloud` it prints the phone's Lusor Cloud address.
- Add `--cloud` to run `devices`, `run`, `scrape` and `crawl` on Lusor Cloud with `LUSOR_API_KEY`, along with `lusor map` and `lusor search`.

Every command prints JSON and exits 0 when it completed, 1 when the run failed and 2 when the request was refused.
