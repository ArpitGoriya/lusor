//! Command chain parser.

/// A single command extracted from a chain.
#[derive(Debug, Clone, PartialEq)]
pub struct ChainedCommand {
    /// The trimmed command string.
    pub command: String,
    /// The operator that follows this command, if present.
    pub operator: Option<ChainOperator>,
}

/// Shell chain operators.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum ChainOperator {
    /// `&&` — execute next only if this succeeds
    And,
    /// `||` — execute next only if this fails
    Or,
    /// `;` — execute next unconditionally
    Seq,
    /// `|` — pipe stdout of this command to stdin of next
    Pipe,
    /// `&` — background the command (treated as separator for validation)
    Background,
}

/// Split on unquoted, unescaped `&&`, `||`, `;`, `|` and `&`.
/// Each command is trimmed of leading/trailing whitespace.
pub fn parse_chain(raw: &str) -> Vec<ChainedCommand> {
    let mut commands = Vec::new();
    let mut push = |part: &str, operator| {
        let command = part.trim();
        if !command.is_empty() {
            commands.push(ChainedCommand {
                command: command.to_owned(),
                operator,
            });
        }
    };

    let mut start = 0;
    let mut quote = None;
    let mut chars = raw.char_indices();
    while let Some((i, ch)) = chars.next() {
        if ch == '\\' {
            chars.next();
            continue;
        }
        if let Some(delimiter) = quote {
            if ch == delimiter {
                quote = None;
            }
            continue;
        }
        let operator = match ch {
            '\'' | '"' => {
                quote = Some(ch);
                continue;
            }
            '&' if chars.as_str().starts_with('&') => {
                chars.next();
                ChainOperator::And
            }
            '|' if chars.as_str().starts_with('|') => {
                chars.next();
                ChainOperator::Or
            }
            '&' => ChainOperator::Background,
            '|' => ChainOperator::Pipe,
            ';' => ChainOperator::Seq,
            _ => continue,
        };
        push(&raw[start..i], Some(operator));
        start = raw.len() - chars.as_str().len();
    }
    push(&raw[start..], None);
    commands
}
