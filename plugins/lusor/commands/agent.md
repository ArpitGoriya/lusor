---
description: Run an autonomous multi-step task on a phone with Lusor's phone agent
argument-hint: <task description>
disable-model-invocation: true
---

# Lusor agent

Run on the phone: $ARGUMENTS

Follow the `phone-tasks` skill:

1. If no task was given, ask the user what the phone agent should do.
2. Call `lusor_list_phones` to pick an online, idle phone. If an existing phone is offline, paused, or unavailable, call `lusor_check_connection` (read-only) to diagnose it instead of re-pairing. Only guide first-time pairing with `lusor_connect_phone` when no phone is paired yet.
3. Call `lusor_agent` with a self-contained prompt naming the app, the goal, and what to report back, with `wait_seconds: 50`.
4. If the task is still running, poll with `lusor_agent_status` (`id` and `wait_seconds: 50`). Never start the same task a second time. If the start returned success without an `id`, call `lusor_agent_status` without an `id` to locate it.
5. If status is `awaiting_human`, show the agent's question. Pass non-secret answers with `lusor_agent_reply`. If the question asks for a password, passcode, or verification code, direct the user to enter it in the Lusor app instead of chat.
6. Return the final answer and recording link when available.
