//! JNI bindings for Android.

use std::fmt::Write;
use std::ptr;

use jni::objects::{JClass, JString};
use jni::sys::jstring;
use jni::JNIEnv;

use crate::parser::ChainOperator;

fn java_string(env: &JNIEnv<'_>, value: &str) -> jstring {
    // JNI forbids NewStringUTF while an exception is pending.
    if env.exception_check().unwrap_or(true) {
        return ptr::null_mut();
    }
    env.new_string(value)
        .map(JString::into_raw)
        .unwrap_or(ptr::null_mut())
}

fn push_json_string(result: &mut String, s: &str) {
    result.push('"');
    for ch in s.chars() {
        match ch {
            '"' => result.push_str("\\\""),
            '\\' => result.push_str("\\\\"),
            '\n' => result.push_str("\\n"),
            '\r' => result.push_str("\\r"),
            '\t' => result.push_str("\\t"),
            c if c.is_control() => {
                write!(result, "\\u{:04x}", u32::from(c)).expect("writing to String is infallible");
            }
            c => result.push(c),
        }
    }
    result.push('"');
}

/// Validate a command string. Returns empty string if valid,
/// or an error message if blocked.
///
/// Kotlin signature: `external fun validateCommand(command: String): String`
#[no_mangle]
pub extern "system" fn Java_ai_lusor_app_AdbCommandLib_validateCommand<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    command: JString<'local>,
) -> jstring {
    let cmd: String = match env.get_string(&command) {
        Ok(s) => s.into(),
        Err(_) => return java_string(&env, "Failed to read command string"),
    };
    match crate::parse_and_validate(&cmd) {
        Ok(_) => java_string(&env, ""),
        Err(e) => java_string(&env, &e.to_string()),
    }
}

/// Parse a chain into a JSON array of commands and their following operators.
///
/// Kotlin signature: `external fun parseChain(command: String): String`
#[no_mangle]
pub extern "system" fn Java_ai_lusor_app_AdbCommandLib_parseChain<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    command: JString<'local>,
) -> jstring {
    let cmd: String = match env.get_string(&command) {
        Ok(s) => s.into(),
        Err(_) => return java_string(&env, "[]"),
    };
    let mut json = String::with_capacity(cmd.len());
    json.push('[');
    for (i, part) in crate::parse_chain(&cmd).into_iter().enumerate() {
        if i != 0 {
            json.push(',');
        }
        json.push_str("{\"cmd\":");
        push_json_string(&mut json, &part.command);
        json.push_str(",\"op\":");
        json.push_str(match part.operator {
            Some(ChainOperator::And) => "\"&&\"",
            Some(ChainOperator::Or) => "\"||\"",
            Some(ChainOperator::Seq) => "\";\"",
            Some(ChainOperator::Pipe) => "\"|\"",
            Some(ChainOperator::Background) => "\"&\"",
            None => "null",
        });
        json.push('}');
    }
    json.push(']');
    java_string(&env, &json)
}

/// Encode plain text for ADB input text command.
///
/// Kotlin signature: `external fun encodeText(text: String): String`
#[no_mangle]
pub extern "system" fn Java_ai_lusor_app_AdbCommandLib_encodeText<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    text: JString<'local>,
) -> jstring {
    let input: String = match env.get_string(&text) {
        Ok(s) => s.into(),
        Err(_) => return java_string(&env, ""),
    };
    java_string(&env, &crate::encode_adb_text(&input))
}
