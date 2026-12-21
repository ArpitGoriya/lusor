# Evidence and limitations

On 2026-12-21, Lusor 0.2.3 local direct and read-only code turns were used on an Infinix X6880 running Android 15 and Google Calendar 2026.48.0-1037621101-release in Asia/Manila. An initial auto-sync-off banner disappeared by the next read without a tap. Remote availability was not established.

Month cells exposed dates and item counts, not intervals. Tapping an empty date at seq 7 opened a blank event editor at seq 8 with ID `com.google.android.calendar:id/event_editor_sheet` and `Add title`, `Cancel`, and `Save`. The untouched blank draft was canceled, returning to the dated view at seq 9. The drawer exposed Schedule, Day, Week, and Month views. After choosing Month, the original date still showed zero items. A read-only `interact --code` call using `page.snapshot()` counted descriptions ending in item or items and checked for the editor ID. Its sanitized result was `{"seq":12,"monthCells":42,"editorOpen":false}`. This confirms that snapshot observation only, not availability or event creation.

Separately, the emulator onboarding reached Google sign-in and stopped. Six offline synthetic scheduling tests passed. They do not verify app navigation or saving. No event was created, and remote scheduling remains unverified.
