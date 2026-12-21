# Challenge submissions

Each submission lives in its own folder named after your GitHub handle under `challenges/submissions/`.

## Track 1 layout (`mobile-agent-debug`)

```text
challenges/submissions/
  your-github-handle/
    solution.mjs   (or solution.py)
    NOTES.md
```

Required files for Track 1:

- `solution.mjs` or `solution.py`: passing solution using only the Node.js 18+ or Python 3.9+ standard library.
- `NOTES.md`: brief explanation of the root cause and fix for each bug.

## Track 2 layout (`custom-app-eval`, recommended)

Track 2 is recommended to stand out because every submission builds a unique offline eval scenario for a distinct app flow.

```text
challenges/submissions/
  your-github-handle/
    custom-app-eval/
      screens.json
      solution.mjs   (or solution.py)
      test.mjs       (or test.py)
      NOTES.md
```

Required files for Track 2:

- `screens.json`: 4 to 6 Lusor-format UI tree snapshots (at least 4 screens) with anonymized or fictional data modeling at least 2 distinct mobile failure modes.
- `solution.mjs` or `solution.py`: zero-dependency Node.js 18+ or Python 3.9+ agent solving the scenario.
- `test.mjs` or `test.py`: zero-dependency test script verifying both the base run and a shifted-ref mutation, exiting with status `0` on pass.
- `NOTES.md`: short summary of the app flow, failure modes modeled, agent strategy, and shifted-ref coverage.

## Local verification before opening a pull request

Track 1:

```bash
HANDLE="your-github-handle"
node challenges/mobile-agent-debug/check.mjs "challenges/submissions/$HANDLE/solution.mjs"
python3 challenges/mobile-agent-debug/check.py "challenges/submissions/$HANDLE/solution.py"
```

Track 2:

```bash
HANDLE="your-github-handle"
node challenges/custom-app-eval/validate.mjs "challenges/submissions/$HANDLE/custom-app-eval"
python3 challenges/custom-app-eval/validate.py "challenges/submissions/$HANDLE/custom-app-eval"
```

## Pull request rules

- Touch only files inside your own `challenges/submissions/` handle folder.
- Do not add `node_modules`, external packages, lockfiles, symlinks, or binary files.
- Do not include API keys, credentials, or real personal data.
- Confirm the local checker or validator exits with status `0` on your submission before opening the pull request.
- Submissions under this directory are for evaluation only and are not shipped in Lusor product code. If you want a skill considered for Lusor's official public catalog, contribute it through `skills-unverified/<app>/` following [`skills/README.md`](../../skills/README.md).
