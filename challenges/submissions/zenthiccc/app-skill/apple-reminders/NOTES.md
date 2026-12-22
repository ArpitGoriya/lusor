# Apple Reminders on iPhone

## What can fool the agent

- `Enable iCloud Syncing?` left `New Reminder` in the tree. A tap returned `ok: true` while the alert stayed up. Check for an alert first. Leave permissions and sync choices to the user.
- A keyboard tip moved `Continue` from e23 to e22. The original tap was rejected. Reacquire by label within the active sheet.
- Saved rows still expose a `Title` text field. The new row starts as a bare `Incomplete` cell, even after typing. Check the field value before `Done` and the cell text after. Avoid `Circle` (completion) and `Notes`.

## Verification

Lusor CLI 0.2.4, local WebDriverAgent, iPhone 13 Pro simulator, iOS 27.2, English. Used direct state, tap and type turns in a clean local list with Contacts denied and iCloud skipped.

Added three similar titles and reopened the list after each save. Retried the first and third requests using exact cell matches. Both stopped before writing. The list stayed at three.

Filtered CLI output from the rejected tap and the final state. For each response, pipe stdout to `jq -c '.output | fromjson | if .code then {code,expectedSeq,currentSeq} else [.elements[] | select(.class=="Cell") | .text] end'`.

```json
{"code":"stale_ref","expectedSeq":7,"currentSeq":8}
```
```json
["Pack demo cable, Incomplete","Pack demo cable adapter, Incomplete","Pack demo cable ties, Incomplete"]
```
