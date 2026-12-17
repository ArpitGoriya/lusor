# Examples

Minimal runnable TypeScript examples for [`@lusor/sdk`](../packages/sdk) 2.1.0. Each folder is a standalone project that installs the SDK from npm.

For complete real-app workflows with declared capabilities, pause gates, JSON Schemas, and verified sample outputs, see [`../kits/`](../kits/).

| Example | What it does |
| --- | --- |
| [`run-agent`](run-agent) | Calls `lusor.agent()` to run a task on a phone, then prints the answer, credits used, and recording link. |
| [`structured-output`](structured-output) | Calls `lusor.agent({ schema })` and validates the returned JSON object against a typed domain parser. |
| [`direct-control`](direct-control) | Calls `lusor.interact()` with `direct` actions (`state` with `seq` and generational `e0..eN` refs, `tap` with `stale_ref` recovery, `screenshot`) followed by a `page.*` code turn. |

## Run one

You need Node 18.17 or later, a Lusor API key, and a connected phone.

1. Create an API key in the [Lusor app](https://app.lusor.ai) under **API keys**.
2. Add a phone under **Phones**: a Lusor Cloud Android, a Lusor Cloud iPhone, or your own paired iPhone or Android phone.
3. Run an example:

```bash
cd run-agent
npm install
LUSOR_API_KEY="lusor_..." npm start
```

Each example picks the first connected phone. Set `LUSOR_DEVICE_ID` to choose a specific phone from `lusor.devices.list()`.

Agent runs use credits, and on a Lusor Cloud Phone, runs and direct turns use phone minutes. See [Credits and minutes](https://docs.lusor.ai/billing/credits-and-minutes).
