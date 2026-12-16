//! ADB command denylist.
//!
//! Single source of truth for blocked commands. Used by both the
//! agent worker and Android device (via JNI).

use std::fmt;

/// Validation error when a command is blocked.
#[derive(Debug, Clone)]
pub struct ValidationError {
    pub command: String,
    pub reason: String,
}

impl fmt::Display for ValidationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Blocked command '{}': {}", self.command, self.reason)
    }
}

impl std::error::Error for ValidationError {}

/// Exact commands that are always blocked.
const BLOCKED_COMMANDS: &[&str] = &[
    "rm",
    "mv",
    "su",
    "reboot",
    "wipe",
    "factory_reset",
    "shutdown",
    "sh",
    "bash",
    "ash",
    "exec",
    "busybox",
    "chmod",
    "chown",
    "mount",
    "umount",
    "dd",
    "mkfs",
    "kill",
    "killall",
];

/// Command prefixes that are blocked.
const BLOCKED_PREFIXES: &[&str] = &[
    "pm uninstall",
    "pm clear",
    "pm disable",
    "pm install",
    "settings put",
    "settings delete",
    "am broadcast",
    "content insert",
    "content delete",
    "content update",
];

const BLOCKED_METACHARACTERS: &[&str] = &["$(", "`", ">", "<", "\n", "\r"];

/// Check if a single command (already split from a chain) is blocked.
pub fn is_blocked(command: &str) -> bool {
    validate_command(command).is_err()
}

/// Validate a single command against the denylist.
/// Returns Ok(()) if the command is safe, Err(ValidationError) if blocked.
pub fn validate_command(command: &str) -> Result<(), ValidationError> {
    let trimmed = command.trim();
    if trimmed.is_empty() {
        return Ok(());
    }

    let lower = trimmed.to_lowercase();

    // Check exact command matches (first word, with path stripping)
    // Catches both `su` and `/system/bin/su`
    let first_word = lower.split_whitespace().next().unwrap_or("");
    let basename = first_word.rsplit('/').next().unwrap_or(first_word);
    for blocked in BLOCKED_COMMANDS {
        if first_word == *blocked || basename == *blocked {
            return Err(ValidationError {
                command: trimmed.to_string(),
                reason: format!("'{}' is a blocked command", blocked),
            });
        }
    }

    // Check prefix matches
    for prefix in BLOCKED_PREFIXES {
        if lower.starts_with(prefix) {
            return Err(ValidationError {
                command: trimmed.to_string(),
                reason: format!("'{}' is a blocked command prefix", prefix),
            });
        }
    }

    check_metacharacters(trimmed)
}

fn check_metacharacters(input: &str) -> Result<(), ValidationError> {
    let mut in_single = false;
    let mut in_double = false;
    for (i, ch) in input.char_indices() {
        if ch == '\'' && !in_double {
            in_single = !in_single;
        } else if ch == '"' && !in_single {
            in_double = !in_double;
        } else if !in_single && !in_double {
            for &meta in BLOCKED_METACHARACTERS {
                if input[i..].starts_with(meta) {
                    return Err(ValidationError {
                        command: input.to_string(),
                        reason: format!("shell metacharacter '{}' is not allowed", meta),
                    });
                }
            }
        }
    }

    Ok(())
}
