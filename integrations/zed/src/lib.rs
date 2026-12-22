use schemars::JsonSchema;
use serde::Deserialize;
use std::env;
use std::fmt;
use zed_extension_api::{
    self as zed, serde_json, settings::ContextServerSettings, Command, ContextServerConfiguration,
    ContextServerId, Project, Result,
};

const SERVER_ID: &str = "lusor";
const DEFAULT_MCP_URL: &str = "https://mcp.lusor.ai/mcp";
const MCP_REMOTE_PACKAGE: &str = "mcp-remote";
const MCP_REMOTE_VERSION: &str = "0.1.38";
const MCP_REMOTE_SCRIPT: &str = "node_modules/mcp-remote/dist/proxy.js";
const AUTH_HEADER_ENV_KEY: &str = "LUSOR_AUTH_HEADER";
const DEFAULT_SETTINGS: &str = "{}";

const INSTALLATION_INSTRUCTIONS: &str = r#"# Lusor MCP Server for Zed

Connect Zed's Agent Panel to real iPhone and Android phones through Lusor's remote MCP server at `https://mcp.lusor.ai/mcp`.

## Authentication

Choose one authentication mode:

1. **OAuth sign-in (default, 19 tools):** Leave settings as `{}`. On first connection, a browser tab opens to sign in to Lusor and pick your workspace. No API key is stored on disk.
2. **Lusor API key (26 tools):** Create an API key at `https://app.lusor.ai` under **API keys** and set `lusor_api_key` in the extension settings below. This unlocks all 26 MCP tools, including cloud phone management and documented `/v1` API operations.

## Custom endpoint

`mcp_url` defaults to `https://mcp.lusor.ai/mcp`. Custom URLs must use `https://`, or `http://` on a loopback host (`localhost`, `127.0.0.1`, or `[::1]`) for local development.
"#;

#[derive(Default, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct LusorContextServerSettings {
    /// Optional Lusor API key for Bearer auth (26 tools). Leave unset to use browser OAuth sign-in (19 tools).
    #[serde(default)]
    lusor_api_key: Option<String>,

    /// Optional custom MCP endpoint URL. Defaults to https://mcp.lusor.ai/mcp. Must use https://, or http:// on loopback.
    #[serde(default)]
    mcp_url: Option<String>,
}

impl fmt::Debug for LusorContextServerSettings {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("LusorContextServerSettings")
            .field(
                "lusor_api_key",
                &self.lusor_api_key.as_ref().map(|_| "[REDACTED]"),
            )
            .field("mcp_url", &self.mcp_url)
            .finish()
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct ValidatedMcpUrl {
    url: String,
    is_loopback_http: bool,
}

impl ValidatedMcpUrl {
    fn parse(raw: &str) -> Result<Self> {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return Err("mcp_url must not be empty".to_string());
        }
        if trimmed
            .bytes()
            .any(|b| b.is_ascii_control() || b.is_ascii_whitespace())
        {
            return Err("mcp_url must not contain whitespace or control characters".to_string());
        }
        if trimmed.contains('?') || trimmed.contains('#') {
            return Err("mcp_url must not include query parameters or fragments".to_string());
        }

        let (is_http, rest) = if let Some(rest) = trimmed.strip_prefix("https://") {
            (false, rest)
        } else if let Some(rest) = trimmed.strip_prefix("http://") {
            (true, rest)
        } else {
            return Err(
                "mcp_url must use https://, or http:// on localhost, 127.0.0.1, or [::1]"
                    .to_string(),
            );
        };

        let authority = rest.split('/').next().unwrap_or("");
        if authority.is_empty() {
            return Err("mcp_url must include a host".to_string());
        }
        if authority.contains('@') {
            return Err("mcp_url must not include embedded credentials".to_string());
        }

        let (host, port) = split_authority(authority)?;
        if let Some(port_str) = port {
            validate_port(port_str)?;
        }

        if is_http && !is_loopback_host(host) {
            return Err(
                "custom mcp_url must use https://, or http:// on localhost, 127.0.0.1, or [::1]"
                    .to_string(),
            );
        }

        Ok(Self {
            url: trimmed.to_string(),
            is_loopback_http: is_http,
        })
    }

    fn as_str(&self) -> &str {
        &self.url
    }

    fn is_loopback_http(&self) -> bool {
        self.is_loopback_http
    }
}

fn split_authority(authority: &str) -> Result<(&str, Option<&str>)> {
    if let Some(rest) = authority.strip_prefix('[') {
        let Some(end) = rest.find(']') else {
            return Err("mcp_url has an unterminated IPv6 host".to_string());
        };
        if end == 0 {
            return Err("mcp_url has an empty IPv6 host".to_string());
        }
        let host = &authority[..=end + 1];
        let remainder = &rest[end + 1..];
        if remainder.is_empty() {
            Ok((host, None))
        } else if let Some(port_str) = remainder.strip_prefix(':') {
            Ok((host, Some(port_str)))
        } else {
            Err("mcp_url has an invalid IPv6 authority".to_string())
        }
    } else if let Some((host, port_str)) = authority.rsplit_once(':') {
        if host.is_empty() || host.contains(':') {
            return Err("mcp_url has an invalid host".to_string());
        }
        Ok((host, Some(port_str)))
    } else {
        Ok((authority, None))
    }
}

fn validate_port(port_str: &str) -> Result<u16> {
    if port_str.is_empty() || !port_str.bytes().all(|b| b.is_ascii_digit()) {
        return Err("mcp_url port must be a valid integer between 1 and 65535".to_string());
    }
    let port: u16 = port_str
        .parse()
        .map_err(|_| "mcp_url port must be a valid integer between 1 and 65535".to_string())?;
    if port == 0 {
        return Err("mcp_url port must be between 1 and 65535".to_string());
    }
    Ok(port)
}

fn is_loopback_host(host: &str) -> bool {
    host.eq_ignore_ascii_case("localhost") || host == "127.0.0.1" || host == "[::1]"
}

#[derive(Clone, PartialEq, Eq)]
struct ValidatedApiKey(String);

impl ValidatedApiKey {
    fn parse(raw: &str) -> Result<Option<Self>> {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return Ok(None);
        }
        if trimmed
            .bytes()
            .any(|b| b.is_ascii_control() || b.is_ascii_whitespace())
        {
            return Err(
                "lusor_api_key must not contain whitespace or control characters".to_string(),
            );
        }
        Ok(Some(Self(trimmed.to_string())))
    }

    fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for ValidatedApiKey {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("[REDACTED]")
    }
}

fn build_command_args_and_env(
    script_path: String,
    endpoint: &ValidatedMcpUrl,
    api_key: Option<&ValidatedApiKey>,
) -> (Vec<String>, Vec<(String, String)>) {
    let mut args = vec![
        script_path,
        endpoint.as_str().to_string(),
        "--transport".to_string(),
        "http-only".to_string(),
    ];
    let mut env_vars = Vec::new();

    if endpoint.is_loopback_http() {
        args.push("--allow-http".to_string());
    }

    // INVARIANT: pass Bearer token via env so mcp-remote never receives secrets in argv.
    if let Some(key) = api_key {
        args.push("--header".to_string());
        args.push(format!("Authorization:${{{AUTH_HEADER_ENV_KEY}}}"));
        env_vars.push((
            AUTH_HEADER_ENV_KEY.to_string(),
            format!("Bearer {}", key.as_str()),
        ));
    }

    (args, env_vars)
}

fn settings_schema_json() -> Result<String> {
    serde_json::to_string_pretty(&schemars::schema_for!(LusorContextServerSettings))
        .map_err(|err| format!("failed to serialize settings schema: {err}"))
}

struct LusorExtension;

impl zed::Extension for LusorExtension {
    fn new() -> Self {
        Self
    }

    fn context_server_command(
        &mut self,
        context_server_id: &ContextServerId,
        project: &Project,
    ) -> Result<Command> {
        let id: &str = context_server_id.as_ref();
        if id != SERVER_ID {
            return Err(format!("unknown context server id: {id}"));
        }

        let raw_settings = ContextServerSettings::for_project(SERVER_ID, project)?;
        let settings: LusorContextServerSettings = match raw_settings.settings {
            Some(value) => serde_json::from_value(value)
                .map_err(|err| format!("invalid lusor context server settings: {err}"))?,
            None => LusorContextServerSettings::default(),
        };

        let endpoint = match settings.mcp_url.as_deref() {
            Some(raw_url) if !raw_url.trim().is_empty() => ValidatedMcpUrl::parse(raw_url)?,
            _ => ValidatedMcpUrl::parse(DEFAULT_MCP_URL)?,
        };
        let api_key = match settings.lusor_api_key.as_deref() {
            Some(raw_key) => ValidatedApiKey::parse(raw_key)?,
            None => None,
        };

        let installed_version = zed::npm_package_installed_version(MCP_REMOTE_PACKAGE)?;
        if installed_version.as_deref() != Some(MCP_REMOTE_VERSION) {
            zed::npm_install_package(MCP_REMOTE_PACKAGE, MCP_REMOTE_VERSION)?;
        }

        let script_path = env::current_dir()
            .map_err(|err| format!("failed to read extension working directory: {err}"))?
            .join(MCP_REMOTE_SCRIPT)
            .to_string_lossy()
            .into_owned();

        let (args, env_vars) = build_command_args_and_env(script_path, &endpoint, api_key.as_ref());

        Ok(Command {
            command: zed::node_binary_path()?,
            args,
            env: env_vars,
        })
    }

    fn context_server_configuration(
        &mut self,
        context_server_id: &ContextServerId,
        _project: &Project,
    ) -> Result<Option<ContextServerConfiguration>> {
        let id: &str = context_server_id.as_ref();
        if id != SERVER_ID {
            return Err(format!("unknown context server id: {id}"));
        }

        Ok(Some(ContextServerConfiguration {
            installation_instructions: INSTALLATION_INSTRUCTIONS.to_string(),
            default_settings: DEFAULT_SETTINGS.to_string(),
            settings_schema: settings_schema_json()?,
        }))
    }
}

zed::register_extension!(LusorExtension);

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeMap;

    #[derive(Deserialize)]
    struct TestExtensionManifest {
        id: String,
        name: String,
        description: String,
        version: String,
        schema_version: i32,
        authors: Vec<String>,
        repository: String,
        context_servers: BTreeMap<String, toml::Value>,
    }

    #[test]
    fn extension_manifest_matches_zed_schema() {
        let raw = include_str!("../extension.toml");
        let manifest: TestExtensionManifest =
            toml::from_str(raw).expect("extension.toml must parse");
        assert_eq!(manifest.id, SERVER_ID);
        assert_eq!(manifest.name, "Lusor");
        assert_eq!(manifest.schema_version, 1);
        assert!(!manifest.description.is_empty());
        assert!(!manifest.version.is_empty());
        assert!(!manifest.authors.is_empty());
        assert_eq!(manifest.repository, "https://github.com/lusor-ai/lusor");
        assert!(manifest.context_servers.contains_key(SERVER_ID));
    }

    #[test]
    fn validates_https_and_loopback_http_urls() {
        let default = ValidatedMcpUrl::parse(DEFAULT_MCP_URL).expect("default URL is valid");
        assert_eq!(default.as_str(), DEFAULT_MCP_URL);
        assert!(!default.is_loopback_http());

        for ok_https in [
            "https://mcp.lusor.ai/mcp",
            "https://staging.lusor.ai:8443/mcp",
            "https://[::1]:8443/mcp",
        ] {
            let parsed = ValidatedMcpUrl::parse(ok_https).expect("https URL should pass");
            assert!(!parsed.is_loopback_http());
        }

        for ok_loopback in [
            "http://localhost:8787/mcp",
            "http://LOCALHOST/mcp",
            "http://127.0.0.1:8787/mcp",
            "http://[::1]:8787/mcp",
            "http://[::1]/mcp",
        ] {
            let parsed =
                ValidatedMcpUrl::parse(ok_loopback).expect("loopback http URL should pass");
            assert!(parsed.is_loopback_http());
        }
    }

    #[test]
    fn rejects_non_https_and_malformed_urls() {
        for bad_url in [
            "",
            "   ",
            "http://mcp.lusor.ai/mcp",
            "http://localhost.evil.com/mcp",
            "http://127.0.0.1.evil.com/mcp",
            "http://0.0.0.0:8787/mcp",
            "http://[::]:8787/mcp",
            "https://user:pass@mcp.lusor.ai/mcp",
            "http://user@localhost:8787/mcp",
            "https://mcp.lusor.ai/mcp?token=abc",
            "https://mcp.lusor.ai/mcp#frag",
            "https://mcp.lusor.ai/mcp\r\nX-Inject: 1",
            "https://mcp.lusor.ai/mcp extra",
            "http://localhost:0/mcp",
            "http://localhost:99999/mcp",
            "http://localhost:abc/mcp",
            "http://[::1/mcp",
            "https://[]/mcp",
            "https://:443/mcp",
            "https:///mcp",
            "file:///etc/passwd",
            "ftp://mcp.lusor.ai/mcp",
        ] {
            assert!(
                ValidatedMcpUrl::parse(bad_url).is_err(),
                "expected URL to be rejected: {bad_url:?}"
            );
        }
    }

    #[test]
    fn validates_and_redacts_api_key() {
        assert_eq!(ValidatedApiKey::parse("   ").expect("blank is None"), None);
        let key = ValidatedApiKey::parse("  test-token-value  ")
            .expect("valid token")
            .expect("some token");
        assert_eq!(key.as_str(), "test-token-value");
        assert_eq!(format!("{key:?}"), "[REDACTED]");

        let bad = "bad-token\r\nX-Inject: 1";
        let err = ValidatedApiKey::parse(bad).expect_err("control chars rejected");
        assert!(!err.contains("bad-token"));
        assert!(!err.contains("X-Inject"));
    }

    #[test]
    fn builds_oauth_and_bearer_commands_without_exposing_key_in_argv() {
        let prod = ValidatedMcpUrl::parse(DEFAULT_MCP_URL).expect("valid prod URL");
        let (oauth_args, oauth_env) =
            build_command_args_and_env("/ext/proxy.js".to_string(), &prod, None);
        assert_eq!(
            oauth_args,
            vec![
                "/ext/proxy.js",
                "https://mcp.lusor.ai/mcp",
                "--transport",
                "http-only",
            ]
        );
        assert!(oauth_env.is_empty());

        let key = ValidatedApiKey::parse("example-secret-placeholder")
            .expect("valid")
            .expect("some");
        let (key_args, key_env) =
            build_command_args_and_env("/ext/proxy.js".to_string(), &prod, Some(&key));
        assert!(key_args
            .iter()
            .all(|arg| !arg.contains("example-secret-placeholder")));
        assert!(key_args.contains(&"Authorization:${LUSOR_AUTH_HEADER}".to_string()));
        assert_eq!(
            key_env,
            vec![(
                "LUSOR_AUTH_HEADER".to_string(),
                "Bearer example-secret-placeholder".to_string()
            )]
        );

        let local = ValidatedMcpUrl::parse("http://127.0.0.1:8787/mcp").expect("valid local URL");
        let (local_args, _) = build_command_args_and_env("/ext/proxy.js".to_string(), &local, None);
        assert!(local_args.contains(&"--allow-http".to_string()));
    }

    #[test]
    fn settings_schema_and_defaults_are_valid() {
        let defaults: LusorContextServerSettings =
            serde_json::from_str(DEFAULT_SETTINGS).expect("default settings must parse");
        assert!(defaults.lusor_api_key.is_none());
        assert!(defaults.mcp_url.is_none());

        let unknown = serde_json::from_str::<LusorContextServerSettings>(r#"{"unknown": true}"#);
        assert!(unknown.is_err());

        let with_key: LusorContextServerSettings =
            serde_json::from_str(r#"{"lusor_api_key": "example-secret-placeholder"}"#)
                .expect("valid key setting");
        let debug_str = format!("{with_key:?}");
        assert!(!debug_str.contains("example-secret-placeholder"));
        assert!(debug_str.contains("[REDACTED]"));

        let schema_str = settings_schema_json().expect("schema serializes");
        let schema: serde_json::Value =
            serde_json::from_str(&schema_str).expect("schema is valid json");
        let props = schema
            .get("properties")
            .and_then(|v| v.as_object())
            .expect("schema has properties");
        assert!(props.contains_key("lusor_api_key"));
        assert!(props.contains_key("mcp_url"));
    }
}
