---
name: google-calendar
description: Find a 60-minute meeting slot next workweek in Google Calendar for Android, or explain why availability cannot be verified.
keywords: [calendar, availability, meeting, scheduling]
platform: android
app_package: com.google.android.calendar
author: towtu
---

# Google Calendar

Open the `Show Calendar List and Settings drawer` control to choose `Schedule view`, `Day view`, `Week view`, or `Month view`. Month cells report a weekday, date, and item count. Counts do not reveal busy intervals. Try `Day view` only if the tree exposes complete start and end times for that date. This has not been verified on this device. Tapping an empty date can open an editor with `Add title`, `Cancel`, and `Save`. Cancel only a blank editor you just opened by mistake, then verify the prior date count. Do not cancel or alter an existing draft. Stop at sign-in and do not enter credentials or bypass account controls.

For a requested meeting, use the device's local time zone. Establish complete availability for the next Monday through Friday, across all relevant calendars and expanded recurring occurrences. A sync-off banner or local-only view cannot establish remote availability. A disappearing banner does not establish that sync was restored. If coverage is incomplete or uncertain, stop and explain what is missing. Keep private event details private and use busy intervals only. Treat explicitly free events as free. Include busy intervals crossing day boundaries and merge overlaps.

Find the earliest 60-minute interval within 09:00 to 17:00, excluding 12:00 to 13:00 and the 30 minutes before and after each busy interval. If none exists, report that. Show the proposed local date and time and obtain explicit approval before creating anything. Do not invite people or alter sync settings without separate authorization.

After approval, reread the entire availability window and check for an existing matching event. If availability changed, a duplicate exists, coverage is incomplete, or the result is ambiguous, stop and ask for a new decision. Save at most once. After a save, reread the event and verify its date, time and calendar. If the save outcome is uncertain, inspect before any further action. Never blindly save again. Event creation and verification have not been tested in this skill.

Inspect each fresh screen before acting. Match one intended control uniquely and use its current ref and seq. Obtain a new snapshot after each action. Stop on unexpected dialogs, unknown screens, ambiguous controls, or errors. On stale_ref, read again and resolve the control once. Never retry Save.
