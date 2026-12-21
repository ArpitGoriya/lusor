# Custom app eval challenge (Track 2)

Build a unique, self-contained offline mobile-agent evaluation scenario for a real-world app flow that nobody has submitted yet.

This track runs offline with zero external dependencies using Node 18+ or Python 3.9+. No phone, emulator, Lusor account, or API key is required. Plan for 30 to 45 minutes.

## Why Track 2

Track 1 tests debugging on a shared hotel fixture. Track 2 lets you design your own multi-screen fixture, model real mobile failure modes, build the agent that solves it, and write a shifted-ref test that proves your agent does not hardcode element refs or values. Because every submission covers a distinct app flow, Track 2 is the recommended way to stand out.

## Step 1: pick an unclaimed app flow

Choose a concrete mobile app task that is not already in `challenges/submissions/` or open pull requests. Examples:

- DoorDash checkout with delivery tip and promo modal
- Uber ride picker with Surge/Wait & Save options and disabled car class
- Amazon product size selector with out-of-stock variants and duplicate Add buttons
- Spotify search with filter chips, duplicate track titles, and pagination
- Airline seat selector, grocery cart substitution, or transit ticket checkout

Use fictional or anonymized text in every fixture. Never include real personal data, account emails, addresses, phone numbers, payment details, or real credentials.

## Step 2: submission folder layout

Place all files inside `challenges/submissions/your-github-handle/custom-app-eval/`:

```text
challenges/submissions/
  your-github-handle/
    custom-app-eval/
      screens.json
      solution.mjs   (or solution.py)
      test.mjs       (or test.py)
      NOTES.md
```

Required files:

- `screens.json`: 4 to 6 Lusor-format UI tree snapshots (at least 4 screens) modeling at least 2 distinct failure modes from the allowed list below.
- `solution.mjs` or `solution.py`: zero-dependency Node 18+ or Python 3.9+ agent that completes the flow against a simulated device.
- `test.mjs` or `test.py`: zero-dependency test script that runs your agent twice (base fixture plus a shifted-ref mutation) and exits with status `0` on pass and non-zero on fail.
- `NOTES.md`: short write-up of the app flow, the modeled failure modes, your agent strategy, and what your shifted-ref run changes.

Do not include `node_modules`, lockfiles, symlinks, or binary files.

## Step 3: `screens.json` schema

Start from [`template/screens.json`](template/screens.json). The validator checks these fields:

| Field | Requirement |
| --- | --- |
| `app` | Non-empty string package or bundle ID (for example `"com.example.quickcart"`) |
| `traps` | Array of at least 2 distinct valid trap names (see table below) |
| `device` | Optional object with positive numeric `width` and `height` and optional `platform` string |
| `screens` | Array of at least 4 screen objects (4 to 6 recommended) |
| `screens[i].seq` | Positive integer, strictly increasing across screens |
| `screens[i].name` | Non-empty string screen identifier |
| `screens[i].elements` | Non-empty array of element objects |
| `elements[j].ref` | Sequential 0-based ref matching `"e0"`, `"e1"`, ..., `"eN"` |
| `elements[j].text` | String (may be `""` for icon-only controls) |
| `elements[j].desc` | String accessibility label or description |
| `elements[j].res` | String resource or view ID |
| `elements[j].bounds` | 4-number array `[l, t, r, b]` with `l >= 0`, `t >= 0`, `r > l`, and `b > t` |
| `elements[j].clickable` | Boolean |
| `elements[j].enabled` | Boolean |

Allowed `traps` values (model at least 2 distinct failure modes):

| Trap | Failure mode |
| --- | --- |
| `stale_ref` | A tap changes screen state and shifts `e0..eN` refs, so reusing an old ref fails with a stale-ref error |
| `overlay_modal` | A sheet, dialog, or banner intercepts taps to underlying controls until dismissed |
| `duplicate_label` | Multiple controls share identical text (for example two `"Select"` or `"Add"` buttons) |
| `price_parsing` | Distractor numbers such as crossed-out promos, unit rates, or savings appear beside the true total |
| `disabled_control` | A matching control is visible but disabled (`enabled: false`), requiring selection of an enabled option |
| `scroll_pagination` | The target item only appears after advancing to a later screen state via scroll or next-page action |

## Step 4: solution and shifted-ref test

Your `solution.mjs` (or `solution.py`) and `test.mjs` (or `test.py`) must run completely offline using only the Node.js 18+ or Python 3.9+ standard library.

Inside `test.mjs` or `test.py`:

1. Load `screens.json` and run your agent on the base scenario, asserting the expected transitions and return summary.
2. Clone `screens.json`, insert at least one extra element on an active screen, renumber `e0..eN` refs, and change dynamic values (such as prices, item names, or confirmation codes), then run your agent again and assert the updated output.
3. Exit with status `0` when both runs pass and non-zero if either fails.

## Step 5: scaffold and validate locally

Copy the starter template into your submission folder:

```bash
HANDLE="your-github-handle"
mkdir -p "challenges/submissions/$HANDLE/custom-app-eval"
cp challenges/custom-app-eval/template/screens.json "challenges/submissions/$HANDLE/custom-app-eval/screens.json"
cp challenges/custom-app-eval/template/NOTES.md "challenges/submissions/$HANDLE/custom-app-eval/NOTES.md"
```

Validate only the fixture schema while drafting `screens.json`:

```bash
HANDLE="your-github-handle"

# JavaScript (Node 18+)
node challenges/custom-app-eval/validate.mjs --schema-only "challenges/submissions/$HANDLE/custom-app-eval"

# Python (Python 3.9+)
python3 challenges/custom-app-eval/validate.py --schema-only "challenges/submissions/$HANDLE/custom-app-eval"
```

Run full validation (hygiene, required files, `screens.json` schema, and `test.mjs` or `test.py` exit status `0`):

```bash
HANDLE="your-github-handle"

# JavaScript (Node 18+)
node challenges/custom-app-eval/validate.mjs "challenges/submissions/$HANDLE/custom-app-eval"

# Python (Python 3.9+)
python3 challenges/custom-app-eval/validate.py "challenges/submissions/$HANDLE/custom-app-eval"
```

Commit only files inside `challenges/submissions/your-github-handle/custom-app-eval/` and open a pull request against `lusor-ai/lusor`.
