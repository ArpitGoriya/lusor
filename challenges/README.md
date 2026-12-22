# Lusor challenges

Self-contained engineering challenges that run offline in 30 to 45 minutes. No phone, emulator, Lusor account, or API key is required.

Submissions in `challenges/submissions/` are for evaluation only and are not shipped in Lusor product code.

## Available tracks

| Track | Challenge | Runtime | Time | Topic |
| --- | --- | --- | --- | --- |
| Track 1 | [`mobile-agent-debug`](mobile-agent-debug/README.md) | Node 18+ or Python 3.9+ | 30 min | Debug four mobile-agent failures against Lusor-format UI tree snapshots |
| Track 2 (recommended) | [`custom-app-eval`](custom-app-eval/README.md) | Node 18+ or Python 3.9+ | 30 to 45 min | Build a unique offline mobile-agent eval scenario for an unclaimed app flow |

Pick Track 2 (`custom-app-eval`) to stand out. Every submission covers a unique real-world app flow instead of repeating the shared Track 1 fixture.

## Fork and pull request workflow

1. Star [`lusor-ai/lusor`](https://github.com/lusor-ai/lusor) on GitHub, and follow and like [Lusor on LinkedIn](https://www.linkedin.com/company/lusor).
2. Fork [`lusor-ai/lusor`](https://github.com/lusor-ai/lusor).
3. Clone your fork and create a branch for your submission.
4. Complete either Track 1 or Track 2 using the setup and verification commands below.
5. Commit only files under `challenges/submissions/` in your own handle directory and open a pull request against `lusor-ai/lusor`.

See [`submissions/README.md`](submissions/README.md) for folder layouts and pull request rules.

## Track 1 (`mobile-agent-debug`)

Copy a starter file into your submission folder:

```bash
HANDLE="your-github-handle"
mkdir -p "challenges/submissions/$HANDLE"

# JavaScript (Node 18+)
cp challenges/mobile-agent-debug/starter-js/solution.mjs "challenges/submissions/$HANDLE/solution.mjs"

# Or Python (Python 3.9+)
cp challenges/mobile-agent-debug/starter-py/solution.py "challenges/submissions/$HANDLE/solution.py"
```

Read [`mobile-agent-debug/README.md`](mobile-agent-debug/README.md), fix all four bugs, add `NOTES.md`, and verify locally:

```bash
HANDLE="your-github-handle"

# JavaScript
node challenges/mobile-agent-debug/check.mjs "challenges/submissions/$HANDLE/solution.mjs"

# Python
python3 challenges/mobile-agent-debug/check.py "challenges/submissions/$HANDLE/solution.py"
```

## Track 2 (`custom-app-eval`, recommended)

Copy the Track 2 template into your `custom-app-eval` folder:

```bash
HANDLE="your-github-handle"
mkdir -p "challenges/submissions/$HANDLE/custom-app-eval"
cp challenges/custom-app-eval/template/screens.json "challenges/submissions/$HANDLE/custom-app-eval/screens.json"
cp challenges/custom-app-eval/template/NOTES.md "challenges/submissions/$HANDLE/custom-app-eval/NOTES.md"
```

Read [`custom-app-eval/README.md`](custom-app-eval/README.md), build `screens.json`, `solution.mjs` (or `solution.py`), `test.mjs` (or `test.py`), and `NOTES.md`, then run the validator:

```bash
HANDLE="your-github-handle"

# JavaScript
node challenges/custom-app-eval/validate.mjs "challenges/submissions/$HANDLE/custom-app-eval"

# Python
python3 challenges/custom-app-eval/validate.py "challenges/submissions/$HANDLE/custom-app-eval"
```

## Contributing an app skill to the official catalog

If you want a skill considered for Lusor's official public catalog, contribute it through `skills-unverified/<app>/` following [`skills/README.md`](../skills/README.md). Community skills are licensed under the MIT License, go through real-phone verification, and earn 2,500 Lusor credits after review and merge. Challenge sample skills under `challenges/submissions/` stay evaluation-only.

## License

Everything under `challenges/` is MIT licensed. See [`LICENSE`](LICENSE).
