# Telegram (Android) notes

Status: DRAFT. Everything marked [VERIFY] must be checked on a real phone before submitting.

## Exact labels and ids

- Package: `org.telegram.messenger`
Verified on the chat list screen (Telegram 13.2.2, Android):
- Search: `EditText`, content-desc `Search Chats`. It is a text field, not a magnifier icon.
- Top bar: `ImageButton`, content-desc `More options`.
- Floating buttons: content-desc `New Message` and `Post Story`. Do not tap them in the read flow.
- Bottom bar text labels: `Chats`, `Contacts`, `Settings`, `Profile`.
- Chat list: `androidx.recyclerview.widget.RecyclerView`, scrollable.
- Resource ids are empty for these nodes, so select by content-desc, text or class, not by id.
Verified on a conversation screen:
- Back: `ImageView`, content-desc `Go back`.
- Header: clickable `FrameLayout` whose content-desc starts with the chat name. Use it to confirm the right chat is open. Do not tap it, it opens the profile.
- Top bar buttons: `Call` and `More options`. Do not tap `Call`.
- Message input: `EditText` with no content-desc, at the bottom. Do not tap it in the read flow.
- Bottom buttons: `Emoji, stickers, and GIFs`, `Attach media`, `Record voice message`. Do not tap them.
- Message list: `androidx.recyclerview.widget.RecyclerView` covering the screen.

## Traps

- The search control changes with scroll position. At the top of the chat list it is an `EditText` with content-desc `Search Chats`. After scrolling down it becomes an `ImageButton` with content-desc `Search` in the top bar, and the title is an `ImageView` with content-desc `Telegram`. Re-read the screen and look for either one.
- Search results mix chats, global users and messages. Pick from the chats section, not "Global search".
- The list reorders as new messages arrive, so refs go stale. Re-read the tree before each tap.
- Unread chats scroll to the first unread message, not the newest. Check the "scroll down" arrow to reach the latest.
- Pinned messages banner can look like a message. It is not part of the history.
- Voice and video messages auto-play on tap, so do not tap them.
- Muted chats and folders can hide the chat. Check the folder tabs if search fails.
- [Add traps you hit on the phone]

## Safety gates

- Read only. Ask the user before sending, forwarding, deleting, pinning, reacting or joining anything.
- Never enter login codes, 2FA passwords or passcodes. Ask the user to do it.
- Do not open links or invite links from messages without asking.
- Keep names and message text out of logs and recordings unless the user agrees.

## How I verified

- Device: MEIZU Note21, Android 14, Telegram 13.2.2
- `npx lusor-ai devices` confirmed the phone as authorized (`"state": "device"`).
- `npx lusor-ai interact app://org.telegram.messenger --direct '{"type":"state"}'` first failed on this Windows machine with an `EPERM: operation not permitted, fchmod` error inside the CLI's own artifact-directory setup code, before it reached the phone (a directory-handle chmod that Windows does not support). After locally patching that call out, the CLI reached the device but then failed to open Telegram via its `monkey -p ... -c android.intent.category.LAUNCHER` launch step, which took 40+ seconds and then errored with `adb: The operation was aborted` on this device (a Meizu Note21). A direct `adb shell am start -W -n org.telegram.messenger/.DefaultIcon` opens the app in about 2 seconds, so the slowness is specific to the CLI's `monkey`-based launch on this device, not to adb or the phone in general. Both look like real Lusor CLI issues worth reporting, not failures of this skill.
- As a workaround I verified the UI directly with `adb shell uiautomator dump` while manually opening each screen (chat list, then a conversation) on the phone, and read the resulting view tree for resource ids, content-desc and class names. Message text and chat names were not read; only control identifiers were recorded.
- Result: pass. The chat list, search field/button, bottom tabs, and conversation screen (header, message input, attach/voice/emoji controls, back button) all matched what is documented above, and no message was sent or edited during the check.
- Evidence: none recorded (no screen recording taken, to avoid exposing notifications or chat contents).
