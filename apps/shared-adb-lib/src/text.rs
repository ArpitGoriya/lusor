//! ADB text encoding.
//!
//! Handles the encoding of plain text for `input text` commands.
//! ADB uses `%s` for spaces and requires escaping of shell-special characters.

/// Characters that need escaping for ADB `input text`.
const SPECIAL_CHARS: &[char] = &[
    '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '-', '+', '=', '[', ']', '{', '}', '\\', '/',
    ':', '"', '\'', '<', '>', ',', '.', '?', '~', '`',
];

/// Encode plain text for use with `adb shell input text`.
///
/// - Spaces become `%s`
/// - Special characters are escaped with backslash
/// - The result can be passed directly to `input text`
pub fn encode_adb_text(text: &str) -> String {
    let mut result = String::with_capacity(text.len() * 2);

    for ch in text.chars() {
        if ch == ' ' {
            result.push_str("%s");
        } else if SPECIAL_CHARS.contains(&ch) {
            result.push('\\');
            result.push(ch);
        } else {
            result.push(ch);
        }
    }

    result
}
