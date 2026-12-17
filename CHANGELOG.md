# Changelog

Full release notes are on [GitHub Releases](https://github.com/lusor-ai/lusor/releases).
The SDK keeps its own changelog in [`packages/sdk/CHANGELOG.md`](packages/sdk/CHANGELOG.md),
with the same versions as [`@lusor/sdk`](https://www.npmjs.com/package/@lusor/sdk) on npm.

## 0.5.0 — 2026-12-17

Open-source release of Lusor's local mobile agent runtime, CLI, Android and iPhone drivers, and terminal integrations. The CLI publishes on npm as [`lusor-ai@0.1.0`](https://www.npmjs.com/package/lusor-ai) while this repository release is `v0.5.0`.

- [`packages/cli`](packages/cli) (`lusor-ai@0.1.0`, AGPL-3.0-only): run `npx lusor-ai` (`devices`, `run`, `scrape`, `crawl`, `interact`, `browser`, `rex`) on your own Android phone over USB `adb`, Wi-Fi `adb connect`, or an emulator, on your own iPhone over USB `iproxy`, an isolated tunnel (`--wda-url`), or an iOS Simulator, or on Lusor Cloud with `--cloud`. Installing globally with `npm install -g lusor-ai` provides both `lusor` and `lusor-ai`.
- [`packages/local`](packages/local) and [`apps/agent-service`](apps/agent-service) (AGPL-3.0-only): local Android and iPhone drivers, multi-page crawl walker, generational snapshot-ref `interact` engine (`--direct`, `--code`, `--prompt`), opt-in `--record` local recording (`recording.mp4` and `steps.json`), and local BYOK video and audio scraping (`scrape`, `crawl`, and `interact` with `--formats video`).
- [`apps/ios-wda`](apps/ios-wda) (BSD-3-Clause) and [`apps/shared-adb-lib`](apps/shared-adb-lib) (MIT): standalone iPhone WebDriverAgent runner with ReplayKit Broadcast H.264 video and app-audio streaming (`LusorBroadcastPipeline`) and the Rust command denylist library.
- [`packages/sdk-python`](packages/sdk-python) (MIT), [`packages/format`](packages/format) (MIT), and [`packages/pi`](packages/pi) (MIT): Python SDK for the Lusor API, UI tree formatter (`@lusor/format`), and standalone Pi extension (`@lusor/pi-phone-use`).
- [`integrations/herdr`](integrations/herdr) and [`integrations/rex`](integrations/rex) (MIT): live phone panes and quick-launch commands for Herdr and Superlogical Rex.
- [`docs`](docs) (MIT): Mintlify documentation source for [docs.lusor.ai](https://docs.lusor.ai).

## 0.4.1 — 2026-12-06

- Crawl is live for every workspace: start at an `app://` address to read that page and the pages its rows and tabs open, filter with `includePaths` and `excludePaths`, and resume stopped crawls with `continueFrom` and `resume`.
- Structured error codes (`<code>: <detail>`) on failed `scrape`, `crawl`, `agent`, and `interact` tasks, documented under `x-lusor-error-codes` in `https://api.lusor.ai/openapi.yaml`.
- Every MCP tool now uses the `lusor_` prefix, and the server adds `lusor_scrape`, `lusor_map`, `lusor_crawl`, and `lusor_interact`.

## 0.4.0 — 2026-12-05

- [`@lusor/sdk`](packages/sdk) 2.0.0: read data from phone apps with `agent`, `scrape`, `map`, `crawl` and `interact`, the calls Firecrawl uses for the web, drive each phone through one handle, `lusor.device(id)`, and follow each run through another, `lusor.session(id)`. Calls on one phone or one run moved onto those handles, some errors now arrive as other error classes, and two error classes are deprecated. Read the [SDK changelog](packages/sdk/CHANGELOG.md) before you upgrade.
- A [web browser skill](skills/web-browser) opens a site on another domain in a new tab, and leaves a tab that shows Lusor alone.
- The [Amazon shopping](skills/amazon-shopping) and [Instagram](skills/instagram) skills open their app with `open_app`.

## 0.3.0 — 2026-11-15

- [`@lusor/sdk`](packages/sdk) 1.3.0: read your plan and remaining credits, see where each run came from and list runs started from other AI apps, read a phone's activity, and preview a deploy with your own proxy. See the [SDK changelog](packages/sdk/CHANGELOG.md).
- The [Amazon shopping skill](skills/amazon-shopping) uses "Buy Now" when you ask to buy now, and otherwise adds to cart.

## 0.2.0 — 2026-11-13

- [`@lusor/sdk`](packages/sdk) 1.2.0: routines can be given a name. See the [SDK changelog](packages/sdk/CHANGELOG.md).

## 0.1.0 — 2026-11-12

The first open-source release.

- [`@lusor/sdk`](packages/sdk) 1.1.0, the TypeScript client for the Lusor API.
- Three app skills in [`skills`](skills): Instagram, Amazon shopping and Google account sign-in.
- Runnable TypeScript [`examples`](examples): run an agent, get structured output, and drive a phone directly.
- The six skills from the 9 November 2026 AndroidWorld run, in [`benchmarks/androidworld/skills`](benchmarks/androidworld/skills).
