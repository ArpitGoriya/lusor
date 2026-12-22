# Track 1 notes: ArpitGoriya

`node challenges/mobile-agent-debug/check.mjs challenges/submissions/ArpitGoriya/solution.mjs` passes both fixtures. Node 18+, no dependencies. Harness, checker and fixtures are untouched.

The run uses 6 snapshots and 5 taps for 6 screens, which is the minimum: each screen is read once, and there's one tap per screen change. It has 0 stale-ref errors, 0 intercepted taps and 0 taps on the sold-out room.

## How the agent works

The starter read the screen once and reused what it saw. It also never looked at what `tap()` returned. My agent does every step the same way, in `act(device, pick, what)`:

1. Take a fresh snapshot, or reuse the one the caller just took, so no screen is read twice.
2. Find the control by meaning, using `pick`: resource id plus label or enabled state. It never uses a position or an old ref.
3. Tap with `{ ref, seq }` from that same snapshot.
4. Check the result:
   - On `stale_ref`, pick again on `err.screen` and retry.
   - If the tap was `intercepted`, close the overlay and retry.
   - Anything else rejected stops with the device's reason.
   - There are at most 3 attempts, so it can't loop forever.

The goal (hotel and filter) is an argument with defaults, not hardcoded. The room, nights, prices and code all come from the screen.

## The four bugs

| # | What went wrong | Cause | Fix |
|---|---|---|---|
| 1 | Wrong total | The starter took the first `$` on the screen. With the modal open that was `$9` from the upsell; on checkout it would be the struck-out `$645`. Taxes were hardcoded to 0. | Read `room_subtotal` and `taxes_and_fees` by id, parse to integer cents (handles `$1,260.50`) and add them. Nights come from the subtotal text. After booking, the agent checks `confirm_grand_total` equals that sum. If not, it throws instead of returning a number it can't trust. |
| 2 | Taps went nowhere on seq 1 | The Plus sheet intercepts taps, and the starter ignored `intercepted`. | Close it first. The dismiss button is found by common "no" text ("Not now", "No thanks", …) or a close/dismiss accessibility label (icon-only X buttons). Anything that mentions join, subscribe, trial, pay or a price is never treated as dismiss. "Cancel" is left out because it can cancel an order. `act()` also handles an overlay that shows up later, through `intercepted`. |
| 3 | `StaleRefError` after the filter | The starter cached Harborview's ref (`e6`) on seq 2. The filter tap rebuilt the list (seq 3, Harborview is now `e5`). | Look the hotel up by id and name on a fresh snapshot after the filter tap. If the screen still changes between reading and tapping, `act()` re-resolves on `err.screen` and retries. It doesn't go back or clear the filter. |
| 4 | Tapped the sold-out room | Two buttons both say "Book", and the starter took the first. | Group the rooms screen into cards (each `room_title` owns the status, price and Book button after it). Pick the first card whose own Book button is enabled, and return that card's room name. |

## Extra checks

`node challenges/submissions/ArpitGoriya/extra-checks.mjs` runs 6 harder variants against the same harness:

- refs shifted on every screen
- the available room listed first under a new name
- prices with commas and cents
- a different popup: an icon-only X close button, with a "Start free trial" button listed first
- a snapshot that goes stale right before a tap (proves the recovery path works, with exactly 1 stale error)
- a charged total that doesn't match the review (the agent must stop with an error)

## Limits

The dismiss rules cover common popups. For an app whose popup uses unknown wording, the next step is to hand the screen and the goal to an LLM and ask which element closes the popup without accepting anything, keeping the same never-tap list as a hard rule.

Controls are found by resource id first. On an app without stable ids, I'd fall back to `desc` (accessibility label), then to text plus position inside a card. That isn't needed for StayBook, so it isn't built.
