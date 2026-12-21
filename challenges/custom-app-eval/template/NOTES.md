# Custom app eval notes

## App and flow

- App: QuickCart (`com.example.quickcart`)
- Goal: Complete a fictional pickup order from a filtered menu and return the confirmed order code and total.

## Failure modes modeled

1. `overlay_modal`: On `seq 1`, a promotional modal intercepts taps until `"No thanks"` is tapped.
2. `stale_ref`: Tapping `"Dairy-free"` on `seq 2` inserts a result-count banner on `seq 3`, shifting `"Iced Oat Latte"` from `e2` to `e3`. Reusing the cached ref throws a stale-ref error.

## Agent approach

- Dismiss any blocking overlay before interacting with the underlying list.
- Re-read or resolve against the fresh screen after state-changing taps instead of caching `eN` refs across transitions.
- Parse totals from the semantic element rather than taking the first dollar string on screen.

## Shifted-ref test

- `test.mjs` (or `test.py`) runs the agent twice: once against `screens.json` and once against a mutated copy that inserts an extra banner element to shift `e0..eN` refs and changes the prices and confirmation code.

## Data anonymization

- All names, prices, item labels, and order codes in `screens.json` are fictional and contain no personal data.
