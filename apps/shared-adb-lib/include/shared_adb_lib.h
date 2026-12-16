/*
 * shared_adb_lib.h — C ABI for the shared denylist core (iOS driver).
 *
 * Mirrors apps/shared-adb-lib/src/ios_ffi.rs. Linked into the
 * Lusor Driver XCTest bundle as libshared_adb_lib.a and surfaced to
 * Swift through Lusor/LusorDriver-Bridging-Header.h.
 *
 * Memory contract: functions that write `reason_out` hand the caller a
 * heap-allocated C string that MUST be released with
 * lusor_ios_free_string(). Strings returned by lusor_ios_version()
 * borrow from a static — do NOT free.
 */

#ifndef SHARED_ADB_LIB_H
#define SHARED_ADB_LIB_H

#ifdef __cplusplus
extern "C" {
#endif

/* Result codes shared across the FFI surface. */
#define LUSOR_IOS_OK 0
#define LUSOR_IOS_DENIED 1
#define LUSOR_IOS_INVALID_INPUT -1

/* Library version (static string — do NOT free). */
const char *lusor_ios_version(void);

/*
 * Validate a verb name against the positively-defined iOS verb set
 * (tap/swipe/type/launch/state/screenshot/key).
 * Returns 1 if allowed, 0 if denied (fail closed on null/non-UTF-8).
 */
int lusor_ios_validate_verb(const char *verb);

/*
 * Validate a command-shaped field (bundle identifier, rect string)
 * against the full denylist: blocked commands, blocked prefixes, and
 * shell metacharacters.
 *
 * Returns LUSOR_IOS_OK when safe, LUSOR_IOS_DENIED when blocked (if
 * `reason_out` is non-NULL it receives a heap-allocated reason string —
 * free with lusor_ios_free_string), or LUSOR_IOS_INVALID_INPUT for
 * null/non-UTF-8 input (fail closed; treat as denied).
 */
int lusor_ios_validate_field(const char *field, char **reason_out);

/*
 * Validate free text typed into the UI for transport only: at most 64 KiB
 * of UTF-8 and no C0 control characters other than tab, newline and
 * carriage return. Shell syntax and command words are ordinary text — no
 * shell runs it on iOS. Same return/reason_out contract as
 * lusor_ios_validate_field.
 */
int lusor_ios_validate_text(const char *text, char **reason_out);

/* Free a string previously returned via `reason_out`. Null-safe. */
void lusor_ios_free_string(char *s);

#ifdef __cplusplus
}
#endif

#endif /* SHARED_ADB_LIB_H */
