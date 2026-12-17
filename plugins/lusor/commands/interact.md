---
description: Open a phone app screen and run a prompt, script, or direct actions on it across turns
argument-hint: <app://address> <prompt or task>
disable-model-invocation: true
---

# Lusor interact

Interact on: $ARGUMENTS

Follow the `phone-app-data` skill:

1. If no target address or instruction was given, ask for the `app://` address (or existing session `id`) and what to do on that screen.
2. Call `lusor_interact` with `url` (to open a new screen) or `id` (to continue an existing `lusor_interact`, `lusor_scrape`, or `lusor_agent` session), plus `prompt`, `code`, or `direct`, optional `formats`, and `wait_seconds: 50`.
3. If the turn is still running, check it by calling `lusor_interact` with only `id` and `wait_seconds: 50`.
4. Return the turn's output and any requested Markdown, JSON, or screenshot. Call `lusor_interact_stop` once the user is done with the session.
