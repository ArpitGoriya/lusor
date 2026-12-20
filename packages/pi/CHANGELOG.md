# Changelog

## [0.3.3]

When local phone discovery cannot run `adb`, `lusor_devices` now preserves the `device_route_unavailable` error code and explains how to fix the setup instead of returning the raw spawn error. Install Android SDK Platform-Tools or add `adb` to `PATH`, then verify with `adb devices -l`. For an iPhone or iOS Simulator, start the Lusor WebDriverAgent runner and pass `wda_url` or set `LUSOR_WDA_URL`.

## [0.3.2]

Updated the package preview banner image and pinned the versioned banner URL in README and package metadata.

## [0.3.1]

Updated the package preview banner image.

## [0.3.0]

Local mode. `lusor_devices`, `lusor_interact`, `lusor_scrape`, `lusor_crawl` and `lusor_agent` take `mode: "local"` and `wda_url` to drive a phone attached to your computer through the `lusor` CLI: an Android phone or emulator over `adb`, or an iPhone or iOS Simulator through the Lusor WebDriverAgent runner. A local call needs no Lusor account, `direct` and `code` turns need no model key, and local screenshots are attached as images. When `mode` is left out, a call runs locally if it names `wda_url`, a `local-` id or a device address, or if `LUSOR_API_KEY` is not set. `lusor_map`, `lusor_search` and `lusor_account` stay on Lusor Cloud.

Structured results. Every tool declares an output schema and returns a matching object, so a Pi `codemode` script reads fields directly: `(await tools.lusor_scrape({ url, schema })).json.model`. The model still gets the same text and images.

`lusor_devices` `occupancy` names where the running task came from. It showed `[object Object]` before.

## [0.2.2]

Republished `0.2.1` with no code changes to refresh npm catalog indexing.

## [0.2.1]

`lusor_account` `add_phone` accepts an uppercase or lowercase two-letter country code, such as `US` or `us`.

## [0.2.0]

New tool `lusor_account`. It shows the workspace's plan and credits left, gives the link and steps to connect your own iPhone or Android phone, lists the app catalog, installs catalog apps on a Lusor Phone and shows their progress, and adds, removes or wipes a Lusor Phone. Adding, removing and wiping a phone first return a preview and change nothing; they run only when called again with `confirm: true` and that preview's `preview_id`.

## [0.1.1]

When a wait ends before a task's status is read, including `wait_seconds: 0`, the task tools return the task id with its status as unknown. They no longer say the task is still running, and they make no status request once the wait is over.

## [0.1.0]

First release. Pi can list your Lusor phones, map an app's screens, scrape and crawl apps, search video apps, run the Lusor phone agent and work on a screen turn by turn, with the tools `lusor_devices`, `lusor_map`, `lusor_scrape`, `lusor_crawl`, `lusor_search`, `lusor_agent` and `lusor_interact`. The `lusor-phone` skill shows Pi which tool fits a job.
