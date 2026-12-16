//! Shared ADB command library.
//!
//! Provides command parsing, denylist validation, and text encoding
//! for both the agent worker and Android device (via JNI).

mod denylist;
mod parser;
mod text;

/// C-callable denylist surface for the iOS driver (Lusor Driver).
/// Compiled on all targets (pure std); only linked by the iOS build.
pub mod ios_ffi;

#[cfg(feature = "android")]
mod jni_bridge;

pub use denylist::{is_blocked, validate_command, ValidationError};
pub use parser::{parse_chain, ChainedCommand};
pub use text::encode_adb_text;

/// Result of validating and parsing a command string.
/// Contains individual commands ready for sequential execution.
#[derive(Debug, Clone)]
pub struct ParsedCommands {
    pub commands: Vec<ChainedCommand>,
}

/// Parse and validate a raw command string.
/// Splits on shell operators (`&&`, `||`, `;`), validates each command
/// against the denylist, and returns them ready for sequential execution.
pub fn parse_and_validate(raw: &str) -> Result<ParsedCommands, ValidationError> {
    let commands = parser::parse_chain(raw);

    for cmd in &commands {
        denylist::validate_command(&cmd.command)?;
    }

    Ok(ParsedCommands { commands })
}
