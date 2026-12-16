//! iOS FFI surface for the denylist (C ABI).
//!
//! Exposes the shared denylist core to the Lusor iOS driver (Swift) as
//! C-callable functions. iOS has no shell, so the gate at the driver
//! boundary is positively-defined:
//!
//! 1. Verb allowlist — only tap/swipe/type/launch/state/screenshot/key/back
//!    may be dispatched to XCUITest (`lusor_ios_validate_verb`).
//! 2. Field validation — command-shaped fields (bundle identifiers,
//!    rect strings) go through the full denylist
//!    (`lusor_ios_validate_field`).
//! 3. Text screening — free text being typed into the UI (`type` text,
//!    `set_value` values) is checked for transport safety only
//!    (`lusor_ios_validate_text`): size, NUL and C0 control characters
//!    other than tab, newline and carriage return. Typed text goes to
//!    XCTest's `typeText:` / `adjustToPickerWheelValue:` and is never
//!    executed by a shell, so shell syntax (`$(`, backticks, `<`, `>`,
//!    newlines) and words like `rm` are legitimate text here.
//!
//! Memory contract: functions that write `reason_out` hand the caller a
//! heap-allocated C string that MUST be released with
//! `lusor_ios_free_string`. All functions are thread-safe and hold no
//! state between calls.

use std::ffi::{CStr, CString};
use std::os::raw::c_char;

use crate::denylist;

/// Positively-defined verb set for the iOS driver.
/// Anything outside this list is denied before XCUITest dispatch.
/// iOS-scoped: nothing on the Android path reads this list.
const IOS_ALLOWED_VERBS: &[&str] = &[
    "tap",
    "swipe",
    "type",
    "launch",
    "state",
    "screenshot",
    "key",
    "back",
];

/// Result codes shared across the FFI surface.
const LUSOR_IOS_OK: i32 = 0;
const LUSOR_IOS_DENIED: i32 = 1;
const LUSOR_IOS_INVALID_INPUT: i32 = -1;

/// Library version, for the Swift side to assert linkage at runtime.
/// Borrows from a static — do NOT free.
#[no_mangle]
pub extern "C" fn lusor_ios_version() -> *const c_char {
    concat!(env!("CARGO_PKG_VERSION"), "\0").as_ptr() as *const c_char
}

/// Validate a verb name against the iOS allowlist.
///
/// Returns 1 if the verb is allowed, 0 if denied (including null or
/// non-UTF-8 input — fail closed).
///
/// # Safety
/// A non-null `verb` must point to a readable, unchanged C string for this call.
#[no_mangle]
pub unsafe extern "C" fn lusor_ios_validate_verb(verb: *const c_char) -> i32 {
    // SAFETY: The caller keeps the C string valid until this function returns.
    let Some(verb) = (unsafe { cstr_to_str(verb) }) else {
        return 0;
    };
    let normalized = verb.trim().to_lowercase();
    i32::from(IOS_ALLOWED_VERBS.contains(&normalized.as_str()))
}

/// Validate a command-shaped field (bundle identifier, rect string)
/// against the full denylist: blocked commands, blocked prefixes, and
/// shell metacharacters.
///
/// Returns `LUSOR_IOS_OK` (0) when the field is safe,
/// `LUSOR_IOS_DENIED` (1) when blocked — in which case, if `reason_out`
/// is non-null, it receives a heap-allocated C string describing the
/// reason (free with `lusor_ios_free_string`) — or
/// `LUSOR_IOS_INVALID_INPUT` (-1) for null/non-UTF-8 input (fail
/// closed; treat as denied).
///
/// # Safety
/// A non-null `field` must point to a readable, unchanged C string for this call.
/// A non-null `reason_out` must point to a separate, aligned, writable pointer slot.
#[no_mangle]
pub unsafe extern "C" fn lusor_ios_validate_field(
    field: *const c_char,
    reason_out: *mut *mut c_char,
) -> i32 {
    // SAFETY: The caller guarantees both pointers meet the validator contract.
    unsafe {
        validate_input(field, reason_out, |field| {
            denylist::validate_command(field).map_err(|err| err.reason)
        })
    }
}

/// Longest typed payload (`type` text, `set_value` value) accepted, in
/// UTF-8 bytes. A transport bound, not a task limit: no iOS layer had one,
/// and 64 KiB is far beyond anything typed in one verb (XCTest types at
/// roughly 60 keys/s, so this is many minutes of typing).
pub const MAX_IOS_TEXT_BYTES: usize = 64 * 1024;

/// Validate free text being typed into the UI (`type` text, a `set_value`
/// picker value) for transport only. XCTest types it into the focused
/// element; no shell ever sees it, so shell metacharacters, newlines and
/// command words are all legitimate text. Rejected: payloads
/// over [`MAX_IOS_TEXT_BYTES`], and C0 control characters (U+0000–U+001F,
/// NUL included) other than tab, newline and carriage return, which XCTest
/// types as Tab and Return.
pub fn validate_ios_text(text: &str) -> Result<(), String> {
    if text.len() > MAX_IOS_TEXT_BYTES {
        return Err(format!(
            "text payload too long: {} bytes, limit {}",
            text.len(),
            MAX_IOS_TEXT_BYTES
        ));
    }
    if let Some(ch) = text
        .chars()
        .find(|c| *c < ' ' && !matches!(c, '\t' | '\n' | '\r'))
    {
        return Err(format!(
            "control character U+{:04X} is not allowed in typed text",
            ch as u32
        ));
    }
    Ok(())
}

/// Validate free text being typed into the UI — see [`validate_ios_text`].
/// Command-shaped fields (bundle ids, rects) keep the full denylist via
/// `lusor_ios_validate_field`.
///
/// Return value and `reason_out` contract match
/// `lusor_ios_validate_field`.
///
/// # Safety
/// A non-null `text` must point to a readable, unchanged C string for this call.
/// A non-null `reason_out` must point to a separate, aligned, writable pointer slot.
#[no_mangle]
pub unsafe extern "C" fn lusor_ios_validate_text(
    text: *const c_char,
    reason_out: *mut *mut c_char,
) -> i32 {
    // SAFETY: The caller guarantees both pointers meet the validator contract.
    unsafe { validate_input(text, reason_out, validate_ios_text) }
}

/// Free a C string previously returned via `reason_out`.
///
/// # Safety
/// `s` must be null or an unchanged, uniquely owned reason pointer returned
/// by this library. Never free the version string or use `s` after freeing it.
#[no_mangle]
pub unsafe extern "C" fn lusor_ios_free_string(s: *mut c_char) {
    if !s.is_null() {
        // SAFETY: The caller transfers the original CString::into_raw pointer back once.
        drop(unsafe { CString::from_raw(s) });
    }
}

/// # Safety
/// A non-null `ptr` must reference a valid, immutable C string for `'a`.
unsafe fn cstr_to_str<'a>(ptr: *const c_char) -> Option<&'a str> {
    if ptr.is_null() {
        return None;
    }
    // SAFETY: `ptr` is non-null and the caller guarantees validity through the terminator.
    unsafe { CStr::from_ptr(ptr) }.to_str().ok()
}

/// # Safety
/// Non-null pointers must satisfy the contract of [`lusor_ios_validate_field`].
unsafe fn validate_input(
    input: *const c_char,
    reason_out: *mut *mut c_char,
    validate: impl FnOnce(&str) -> Result<(), String>,
) -> i32 {
    // SAFETY: The input remains readable and unchanged for the validation call.
    let (code, reason) = match unsafe { cstr_to_str(input) } {
        Some(value) => match validate(value) {
            Ok(()) => return LUSOR_IOS_OK,
            Err(reason) => (LUSOR_IOS_DENIED, reason),
        },
        None => (
            LUSOR_IOS_INVALID_INPUT,
            "invalid input (null or non-UTF-8)".to_owned(),
        ),
    };
    if !reason_out.is_null() {
        let reason = CString::new(reason).unwrap_or_else(|_| c"denied".to_owned());
        // SAFETY: The caller provides an aligned, writable slot separate from the input.
        unsafe { reason_out.write(reason.into_raw()) };
    }
    code
}
