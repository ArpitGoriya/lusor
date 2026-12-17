https://github.com/user-attachments/assets/16eac55f-952c-48aa-9e01-51fecf0780d3

<p align="center">
  <a href="https://docs.lusor.ai"><img src="https://img.shields.io/badge/docs-docs.lusor.ai-111111" alt="Docs"></a>
  <a href="https://www.npmjs.com/package/@lusor/sdk"><img src="https://img.shields.io/npm/v/@lusor/sdk?color=111111&label=%40lusor%2Fsdk" alt="@lusor/sdk on npm"></a>
  <a href="https://www.npmjs.com/package/lusor-ai"><img src="https://img.shields.io/npm/v/lusor-ai?color=111111&label=lusor-ai" alt="lusor-ai on npm"></a>
  <a href="NOTICE"><img src="https://img.shields.io/badge/license-AGPL--3.0%20%2F%20MIT-111111" alt="AGPL-3.0 and MIT licenses"></a>
  <a href="https://github.com/lusor-ai/lusor"><img src="https://img.shields.io/github/stars/lusor-ai/lusor?style=flat&color=111111" alt="GitHub stars"></a>
</p>

<p align="center">
  <a href="https://x.com/lusor_ai"><img src="https://img.shields.io/badge/Follow%20on%20X-000000?style=for-the-badge&logo=x&logoColor=white" alt="Follow on X"></a>
  <a href="https://discord.gg/9tET4gQPV4"><img src="https://img.shields.io/badge/Join%20the%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Join the Discord"></a>
</p>

**Turn mobile apps into agent-ready data.** Scrape, crawl and interact with mobile app data on iOS and Android devices. Lusor agents use real apps on a real phone: your own iPhone or Android, or a Lusor Phone in the cloud. Give an agent a task in plain language. It opens the apps, taps, types and swipes, asks you when it needs you, and can save a recording of every step.

## Why Lusor

- **116/116 on AndroidWorld.** Google Research's benchmark of 116 tasks across 20 Android apps, graded on Mobilerun's fork of its grader. That's the Lusor Harness at the build in production on 9 November 2026; the open-source release in this repository has not been benchmarked. [Results](https://lusor.ai/benchmarks/androidworld)
- **48.2 s median per task, $2.95 for all 116.** Measured model cost for the whole run, helper checks included.
- **Your phone or a cloud phone.** Your own iPhone or Android, or a Lusor Phone in the cloud.
- **Seven AI apps, one setup.** Use Lusor from Claude, ChatGPT, Cursor, Codex, Grok, Hermes or Pi. [Power your agent](#power-your-agent)
- **The phone part, handled.** Connecting the phone, reading the screen and acting on it, with recordings enabled by default on Lusor Cloud and opt-in with `--record` on local runs. You send a task and get the result.

⭐ Star this repo to follow new releases.

---

## Feature overview

| Feature | What it does |
| --- | --- |
| [**Agents**](https://docs.lusor.ai/agents/create-an-agent) | A persistent agent with its own phones, model and instructions. |
| [**Tasks and sessions**](https://docs.lusor.ai/agents/send-a-turn) | Send a task in plain language, follow the run live, and read the result. |
| [**Questions**](https://docs.lusor.ai/agents/answer-the-agent) | At a sign-in or a decision, the agent pauses, asks you, and waits for your answer. |
| [**Structured output**](https://docs.lusor.ai/agents/structured-output) | Get the result back as JSON in a shape you define. |
| [**Recordings**](https://docs.lusor.ai/agents/follow-a-session) | Watch a task back as video, or step through it action by action. |
| [**Direct turns**](https://docs.lusor.ai/interact/direct) | Read the screen, tap, type, swipe and launch apps yourself, up to 100 actions per turn, with no model. |
| [**Live view**](https://docs.lusor.ai/phones/live-view) | Stream a phone's screen into your own app over WebRTC. |
| [**Lusor Phones**](https://docs.lusor.ai/help/lusor-phones) | Phones in the cloud. Set each one's location, timezone and language. |
| [**Phone numbers and email**](https://docs.lusor.ai/phones/phone-numbers-and-email) | Read the SMS and email that arrive at your workspace's phone numbers and Lusor Inbox addresses. |
| [**App skills**](skills) | Plain-Markdown guides that teach an agent to use a specific app. |

## Which Lusor do I need?

| You want to | Use | Start here |
| --- | --- | --- |
| Hand tasks to an agent on your own **iPhone** | The Lusor iPhone app, in public beta on TestFlight (iOS 17+). An agent uses the iPhone without a computer on iOS 27, and through Lusor for Mac (Apple silicon) on iOS 17 to 26 | [Join the TestFlight beta](https://testflight.apple.com/join/uk1zgamU) · [Install the iPhone app](https://docs.lusor.ai/help/install-the-iphone-app) · [Connect your iPhone](https://docs.lusor.ai/help/connect-your-iphone) |
| Hand tasks to an agent on your own **Android** phone | Lusor Launcher on the phone. No cable; you approve its sign-in once from a computer | [Connect your Android phone](https://docs.lusor.ai/help/connect-your-android) |
| Give the agent **its own phone** | A Lusor Phone in the cloud, from [app.lusor.ai](https://app.lusor.ai) | [Lusor Phones](https://docs.lusor.ai/help/lusor-phones) |
| Run agents **from your own code** | The Lusor API and `@lusor/sdk` | [Quickstart](#quickstart) |
| Run the agent **on your own computer** with your own **iPhone or Android** phone and your own model key, with no Lusor account | Lusor Local and the `lusor` command, in this repository | [Run locally on your phone](#run-locally-on-your-phone-android-or-iphone) |
| Use your phones from **Claude, ChatGPT, Cursor, Codex** and other AI apps | The Lusor MCP server | [Power your agent](#power-your-agent) |

## Quickstart

**In the app**

1. Sign in at [app.lusor.ai](https://app.lusor.ai).
2. Open **Phones** → **Add phone** and pick **Personal iPhone**, **Personal Android** or **Lusor Android** (a Lusor Phone).
3. Create an agent, give it the phone, and send it a task.

**From code**

Create a key in the app under **Settings → API Keys**, then install the SDK:

```bash
npm install @lusor/sdk
export LUSOR_API_KEY="lusor_..."
```

```ts
import { randomUUID } from "node:crypto";
import { LusorClient } from "@lusor/sdk";

const lusor = new LusorClient({ apiKey: process.env.LUSOR_API_KEY! });

// 1. Find a connected phone and create an agent on it
const phone = (await lusor.devices.list()).find((p) => p.connected)!;
const { data: agent } = await lusor.agents.create({
  name: "My agent",
  devices: [{ device_id: phone.id }],
});

// 2. Send it a task
const run = await lusor.agents.turns.create({
  id: agent.id,
  prompt: "Open Settings and tell me which software version this phone runs.",
  "Idempotency-Key": randomUUID(),
});

// 3. Wait for the result
const done = new Set(["completed", "complete", "failed", "cancelled"]);
while (!done.has((await run.status()).status)) {
  await new Promise((r) => setTimeout(r, 3000));
}
const session = await run.get();
console.log(session.status, session.output);
```

<details>
<summary>The same with curl</summary>

```bash
# 1. Find a connected phone
curl https://api.lusor.ai/v1/devices -H "X-Api-Key: $LUSOR_API_KEY"

# 2. Create an agent on it
curl https://api.lusor.ai/v1/agents \
  -H "X-Api-Key: $LUSOR_API_KEY" -H "Content-Type: application/json" \
  -d '{ "name": "My agent", "devices": [{ "device_id": "<device id>" }] }'

# 3. Send it a task
curl https://api.lusor.ai/v1/agents/<agent id>/turns \
  -H "X-Api-Key: $LUSOR_API_KEY" -H "Content-Type: application/json" \
  -H "Idempotency-Key: first-task" \
  -d '{ "prompt": "Open Settings and tell me which software version this phone runs." }'
```

</details>

The example creates a named agent with `agents.create` and sends it a task with `agents.turns.create`, which returns the handle of the run the task starts. The full walkthrough, including how to follow the session and answer the agent's questions, is in the [Quickstart](https://docs.lusor.ai/quickstart). Runnable examples that install the SDK from npm are in [`examples`](examples).

The SDK's [README](packages/sdk/README.md) also covers the app-data calls that `@lusor/sdk` 2.0.0 adds: `agent()`, which runs one task in a single call without a named agent, `scrape()`, `map()`, `crawl()` and `interact()`, and `lusor.device(id)`. The [changelog](packages/sdk/CHANGELOG.md) lists every change.

---

## Power your agent

Give your AI app your phones through the Lusor MCP server at `https://mcp.lusor.ai/mcp`. You sign in with your Lusor account; the app never sees a key.

| App | Add Lusor |
| --- | --- |
| [Claude Code](https://docs.lusor.ai/connect/claude) | `claude mcp add --transport http lusor https://mcp.lusor.ai/mcp` |
| [Codex](https://docs.lusor.ai/connect/codex) | `codex mcp add lusor --url https://mcp.lusor.ai/mcp`, then `codex mcp login lusor` |
| [Pi](https://docs.lusor.ai/connect/pi) | `pi mcp add lusor --url https://mcp.lusor.ai/mcp` |
| [Hermes](https://docs.lusor.ai/connect/hermes) | `hermes mcp add --url https://mcp.lusor.ai/mcp --auth oauth lusor` |
| [Cursor](https://docs.lusor.ai/connect/cursor) | [Add Lusor to Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=lusor&config=eyJ1cmwiOiJodHRwczovL21jcC5sdXNvci5haS9tY3AifQ==) |
| [Claude](https://docs.lusor.ai/connect/claude), [ChatGPT](https://docs.lusor.ai/connect/chatgpt), [Grok](https://docs.lusor.ai/connect/grok) | Add a custom connector with the URL above |

**Building with a coding agent?** Point it at [docs.lusor.ai/llms.txt](https://docs.lusor.ai/llms.txt), the index of every docs page in a form it can read. [Docs for AI agents](https://docs.lusor.ai/connect/for-agents) covers the API spec too.

---

## What's in this repository

| Path | What it is |
| --- | --- |
| [`packages/sdk`](packages/sdk) | `@lusor/sdk`, the TypeScript client for the Lusor API: agents, sessions, phones and direct control, typed from the OpenAPI spec. MIT. |
| [`packages/sdk-python`](packages/sdk-python) | `lusor`, the Python client for the Lusor API: every call `@lusor/sdk` makes, in Python's snake case. Install it from a wheel built in that directory. MIT. |
| [`packages/cli`](packages/cli) | `lusor-ai`, the command-line tool. `npx lusor-ai` or `bunx --bun lusor-ai` runs the agent, scrapes and crawls on your own phone, or on Lusor Cloud with `--cloud`. Installing it globally with `npm install -g lusor-ai` adds the `lusor` command (and `lusor-ai`). AGPL-3.0-only. |
| [`packages/local`](packages/local) | `@lusor/local`, Lusor Local: the Android driver over `adb`, the iPhone driver over WebDriverAgent, the UI tree reader, the crawl walker, the screen checks and the recorder that saves a run as `recording.mp4` and `steps.json`. AGPL-3.0-only. |
| [`apps/agent-service`](apps/agent-service) | The Lusor Harness: the agent loop, its phone tools, the scrape and crawl runners and the `lusor-local` command. AGPL-3.0-only. |
| [`packages/format`](packages/format) | `@lusor/format`, which writes a screen's elements as text for the model. MIT. |
| [`packages/pi`](packages/pi) | `@lusor/pi-phone-use`, the [Pi](https://pi.dev) extension that reads app screens, crawls apps, searches video apps and runs agents on your phones through Lusor Cloud. MIT. |
| [`apps/ios-wda`](apps/ios-wda) | The Lusor WebDriverAgent runner, a fork of Appium's WebDriverAgent v16.5.0. Lusor Local drives a local iPhone or iOS Simulator through it. BSD-3-Clause. |
| [`apps/shared-adb-lib`](apps/shared-adb-lib) | A Rust library that checks each command's fields and text against a denylist. `apps/ios-wda` links it and runs the check before it acts. MIT. |
| [`integrations/herdr`](integrations/herdr) | Herdr Mod and Layout for listing phones, launching `lusor-ai` tasks and viewing live screens beside your terminals. MIT. |
| [`integrations/rex`](integrations/rex) | Rex phone panes (`rexphone`) for viewing and driving local Android, iPhone and Lusor Cloud screens inside Superlogical Rex on macOS. MIT. |
| [`examples`](examples) | Runnable TypeScript examples: run an agent, get structured output, and drive a phone directly. MIT. |
| [`skills`](skills) | App skills: plain-Markdown guides that teach an agent to use a specific app, one folder per app. MIT. |
| [`skills-unverified`](skills-unverified) | Community and draft skills, before they are verified on a real phone. MIT. |
| [`benchmarks/androidworld`](benchmarks/androidworld) | Evidence from Lusor's AndroidWorld run, including the six app skills written for AndroidWorld's test apps, which were in Lusor's skill catalog during the 9 November run. Published as benchmark evidence; Lusor's agent doesn't load them. MIT. |

## Open source and Lusor Cloud

| | In this repository (MIT, AGPL-3.0 and BSD-3-Clause) | Lusor Cloud ([app.lusor.ai](https://app.lusor.ai)) |
| --- | --- | --- |
| API client | `@lusor/sdk` and `lusor` for Python | The Lusor API they call |
| App skills | The skills catalog | Loaded into every agent run |
| Agent | Lusor Local runs the Lusor Harness on your own computer with your own model key and needs no Lusor account. It reads the phone's UI tree with `--read tree`, the default. `--read hybrid` and `--read screen` send screenshots to your own vision model. `crawl` opens the pages an Android app's list leads to. `scrape --formats video` watches a feed app on one phone and reads each video with your own vision model and transcriber. `--record` saves the run as `recording.mp4` and `steps.json` on your computer | The hosted Lusor Harness, with Lusor's tuned screen reading, hosted replays, questions you answer in the app and structured output. `map` lists an app's known screens, and `search` reads the videos a video app's search finds |
| Phones | Your own Android phone over `adb`, and your own iPhone or an iOS Simulator through the runner in `apps/ios-wda`, built with Xcode on a Mac. `lusor browser` connects Playwright to Chrome on an Android phone over the Chrome DevTools Protocol | Your own iPhone or Android, paired without Xcode through Lusor for Mac, Lusor Launcher or the Lusor iPhone app ([Join the TestFlight beta](https://testflight.apple.com/join/uk1zgamU) · [Install the iPhone app](https://docs.lusor.ai/help/install-the-iphone-app), no computer on iOS 27), and Lusor Phones in the cloud |
| AI apps | | The Lusor MCP server |

## Run locally on your phone (Android or iPhone)

Lusor Local runs the agent, scrapes and crawls on your own phone from your own computer. It calls the model with your own API key and needs no Lusor account. The `lusor` command runs it without a clone of this repository.

You need:

- Node 22.19 or later, or [Bun](https://bun.sh). With Bun, run the command as `bunx --bun lusor-ai`. Or install it globally with `npm install -g lusor-ai` to add the `lusor` command (and `lusor-ai`).
- For an Android phone: `adb` on your `PATH`, and the phone with USB debugging turned on. An Android emulator works too.
- For an iPhone: a Mac with Xcode. See [iPhone and iOS Simulator](#iphone-and-ios-simulator).
- An API key for your model provider. The default model is `deepseek/deepseek-flash`, which reads `DEEPSEEK_API_KEY`. `--model` picks another one, such as `anthropic/claude-sonnet-4-6` with `ANTHROPIC_API_KEY` set.

```bash
export DEEPSEEK_API_KEY="sk-..."

# List the Android phones attached over adb, and an iPhone whose runner answers at 127.0.0.1:8100
npx lusor-ai devices

# Give the agent a task and save a video of the run
npx lusor-ai run "Open Settings and tell me which Android version this phone runs." --record

# Let your own vision model look at screenshots as well as the UI tree
export ANTHROPIC_API_KEY="sk-ant-..."
npx lusor-ai run "Which colour is the Settings icon?" --read hybrid --model anthropic/claude-sonnet-4-6

# Read an app page as Markdown, with a screenshot of its first screen
npx lusor-ai scrape app://settings --read hybrid --formats markdown,screenshot

# Crawl Settings and the pages its first two rows open
npx lusor-ai crawl app://settings --limit 3

# Watch five TikTok videos: your vision model reads each one, your transcriber its speech
export OPENAI_API_KEY="sk-..."
npx lusor-ai crawl app://tiktok --formats video --limit 5

# Print the address of Chrome's DevTools Protocol on an Android phone, for Playwright
npx lusor-ai browser
```

`devices` prints a JSON array of the phones it finds, and `[]` when no phones are connected. When `adb` is missing and no iPhone runner responds, it prints a structured error and exits 2. `run`, `scrape` and `crawl` each print one JSON object. The exit code is 0 when the command completed, 1 when the run failed, and 2 when the request was refused before anything ran. You can leave out `--device` when exactly one phone is found. `npx lusor-ai --help` lists every option, and the [`lusor-ai` README](packages/cli/README.md) covers each command.

Lusor Local reads the UI tree by default and sends that screen text to your configured model provider. With `--read hybrid` the model also looks at screenshots, and with `--read screen` it reads screenshots only. Both send the phone's screenshots to the model you run with, which must accept images. `scrape --read hybrid --formats markdown,screenshot` also saves the first screen's screenshot and returns its path.

A local crawl reads the UI tree. On an Android phone over `adb`, it opens the rows of the start page and reads each page they open. It moves each list with a slow drag and judges each open and each Back on the UI tree. `--limit` takes 1 or more pages, 10 by default, and `--max-depth` takes 0 to 2, 2 by default.

`scrape --formats video` watches one video of a feed app such as `app://tiktok`, `app://instagram/reels` or `app://youtube/shorts`. It opens the app and records a clip of the video for `--max-seconds`, 15 seconds by default. Your own vision model reads still frames of the clip and returns the handle, caption, like and comment counts, scenes, text on screen and sound title. Your own Whisper-compatible transcriber turns the clip's audio into `transcript` and `transcriptChunks`. `crawl --formats video` does the same for up to `--limit` videos, 10 by default, swiping to the next video after each and returning one document per video. `--prompt` asks each video a question and adds `answer` and `match`. Both open the app where it was left, so open the Reels or Shorts tab first. `interact --formats video` watches the video on the screen a turn ended on.

The vision model is any OpenAI-compatible `/chat/completions` endpoint that accepts images: set `LUSOR_VIDEO_READER_BASE_URL`, `LUSOR_VIDEO_READER_API_KEY` and `LUSOR_VIDEO_READER_MODEL`, or set `OPENAI_API_KEY`. The transcriber reads `LUSOR_VIDEO_TRANSCRIBER_API_KEY` or `OPENAI_API_KEY`. `LUSOR_VIDEO_TRANSCRIBER_BASE_URL` and `LUSOR_VIDEO_TRANSCRIBER_MODEL` name another endpoint and model, `whisper-1` by default. Without a transcriber key, each `transcript` is `null` and `warning` says why. An iPhone clip carries the app's audio when ReplayKit Broadcast sends it. An Android clip is video only, so it has no transcript. Each video's frames are saved in the session directory, and `--record` also keeps each clip. `ffmpeg` must be on your `PATH`.

Local runs record video only when you pass `--record`. It saves `recording.mp4` and `steps.json` under `./lusor-artifacts/sessions/<session id>/`, or the directory named by `--artifacts <dir>`. An Android phone records with `adb screenrecord`. Recording files stay on your machine and are never uploaded to Lusor, while your configured model, vision and transcription providers receive the screen content, video frames and app audio you choose to send.

`lusor browser` forwards a local port to Chrome on an Android phone over `adb` and prints its `wsUrl`. Connect Playwright to it with `chromium.connectOverCDP`. Chrome has to be running on the phone, and the forward stays open until you press Ctrl-C.

Lusor Cloud adds Lusor Phones, iPhone and Android pairing without Xcode, Lusor's tuned screen reading, hosted replays, `map` and `search`.

### iPhone and iOS Simulator

Lusor Local drives an iPhone through the Lusor WebDriverAgent runner in [`apps/ios-wda`](apps/ios-wda).

1. On a Mac with Xcode, build the runner with the commands in the [`apps/ios-wda` README](apps/ios-wda/README.md). Start it on the iPhone or on an iOS Simulator with `xcodebuild test-without-building`.
2. For an iPhone on USB, forward the runner's port to your Mac with `iproxy 8100 8100`, from libimobiledevice. A Simulator's runner already answers on `127.0.0.1:8100`.
3. Point `lusor` at the runner with `--wda-url`, or set `LUSOR_WDA_URL` once:

```bash
npx lusor-ai devices --wda-url http://127.0.0.1:8100
npx lusor-ai run "Open Settings and turn on dark mode" --wda-url http://127.0.0.1:8100 --record

export LUSOR_WDA_URL=http://127.0.0.1:8100
npx lusor-ai scrape app://settings
```

When neither is set, a local command looks for a runner at `http://127.0.0.1:8100`. On an iPhone, `--record` records the runner's H.264 stream, and `ffmpeg` on your `PATH` writes it as `recording.mp4`. Only ReplayKit Broadcast sends the app's audio, and only while the app plays sound, so a Broadcast recording can still be video only. When you reach the runner through `iproxy`, forward ports 9300, 9301 and 9302 as well as 8100. When Broadcast does not start, `--record` takes the runner's screenshot stream, and when no stream starts, it saves screenshots and `ffmpeg` joins them into the video. Both are video only. Without `ffmpeg`, the screenshots stay in a folder. The same streams feed `scrape --formats video`, which starts Broadcast once for all its clips. A crawl opens rows only on an Android phone over `adb`, and `lusor browser` works on Android only.

### Run from a clone

To run Lusor Local from a clone of this repository, install it with [Bun](https://bun.sh) and run `src/lusor-local.ts` from `apps/agent-service`. It takes the same commands and options as `lusor`, without `--cloud` and `browser`:

```bash
git clone https://github.com/lusor-ai/lusor.git
cd lusor
(cd packages/local && bun install) && (cd apps/agent-service && bun install)
cd apps/agent-service

bun run src/lusor-local.ts devices
bun run src/lusor-local.ts run "Open Settings and tell me which Android version this phone runs."
bun run src/lusor-local.ts crawl app://settings --limit 3
```

`--device <serial>` picks the phone when more than one is attached. Without `--model`, the harness uses the model in [`config.toml`](apps/agent-service/config.toml) and that provider's key. The [harness README](apps/agent-service/README.md) covers running a task from your own code and the harness's extension points.

## Benchmark data

Every task from the AndroidWorld run on 9 November 2026 is published, so the result can be checked:

- [Results](https://lusor.ai/benchmarks/androidworld): the score on both graders, with time and cost.
- [All 116 tasks](https://lusor.ai/benchmarks/androidworld/tasks): each task's result, steps and video.
- [Raw data](https://data.lusor.ai/benchmarks/androidworld/2026-11-09/index.json): `task.json`, `steps.json` and the video for every task, with [SHA256SUMS](https://data.lusor.ai/benchmarks/androidworld/2026-11-09/SHA256SUMS).
- [lusor-ai/androidworld](https://github.com/lusor-ai/androidworld): the method, per-task results and step data in one repository.

The score is from the Lusor Harness at the build in production on 9 November 2026, with DeepSeek V4.1 Flash (low effort) choosing its actions. The open-source release is a separate version and has not been benchmarked.

## Resources

- [Documentation](https://docs.lusor.ai)
- [API reference](https://docs.lusor.ai/api-reference/introduction)
- [SDK changelog](packages/sdk/CHANGELOG.md)
- [Help Center](https://docs.lusor.ai/help)

## Contributing

Issues and pull requests are welcome, and new app skills especially. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Responsible use

Use Lusor only with accounts and apps you are allowed to use, and follow each app's terms. App skills cover navigation and app use; skills that get around an app's security, rate limits or terms are not accepted.

## License

The repository root, `packages/cli`, `packages/local` and `apps/agent-service` are licensed under GNU AGPL-3.0-only. See [LICENSE](LICENSE). `packages/sdk`, `packages/sdk-python`, `packages/pi`, `packages/format`, `apps/shared-adb-lib`, `integrations/herdr`, `integrations/rex`, `examples`, `skills`, `skills-unverified`, `benchmarks` and `docs` are licensed under the MIT License, each with its own `LICENSE` file. `apps/ios-wda` is a fork of WebDriverAgent under the BSD 3-Clause License, in [`apps/ios-wda/LICENSE`](apps/ios-wda/LICENSE). [NOTICE](NOTICE) lists every license in the repository, including the third-party code.

---

[Website](https://lusor.ai) · [Docs](https://docs.lusor.ai) · [Discord](https://discord.gg/9tET4gQPV4) · [X](https://x.com/lusor_ai) · [Privacy](https://lusor.ai/privacy) · [Terms](https://lusor.ai/terms)
