import re
import unittest
from pathlib import Path
from urllib.parse import urlparse

import yaml

ROOT = Path(__file__).resolve().parent.parent
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+$")
ALLOWED_METADATA_KEYS = {"tags", "sourceCodeUrl", "description", "author", "license", "iconUrl"}
ALLOWED_MCP_KEYS = {"name", "serverName", "faviconUrl", "connectionTimeout", "url", "type", "apiKey", "requestOptions"}
ALLOWED_RULE_KEYS = {"name", "rule", "description", "globs", "regex", "alwaysApply", "invokable"}


def validate_base_block(doc: dict) -> None:
    assert isinstance(doc, dict), "YAML root must be a mapping"
    assert isinstance(doc.get("name"), str) and doc["name"].strip()
    assert isinstance(doc.get("version"), str) and SEMVER_RE.match(doc["version"])
    assert doc.get("schema") == "v1"
    metadata = doc.get("metadata")
    if metadata is not None:
        assert isinstance(metadata, dict)
        for key, value in metadata.items():
            assert key in ALLOWED_METADATA_KEYS, f"unexpected metadata key: {key}"
            assert isinstance(value, str) and value.strip(), f"metadata.{key} must be a non-empty string"


def validate_http_mcp_server(server: dict) -> None:
    assert isinstance(server, dict)
    for key in server:
        assert key in ALLOWED_MCP_KEYS, f"unexpected mcpServer key: {key}"
    assert isinstance(server.get("name"), str) and server["name"].strip()
    assert server.get("type") == "streamable-http"
    url = server.get("url")
    assert isinstance(url, str)
    parsed = urlparse(url)
    assert parsed.scheme == "https" and parsed.netloc == "mcp.lusor.ai" and parsed.path == "/mcp"
    api_key = server.get("apiKey")
    if api_key is not None:
        assert isinstance(api_key, str)
        assert api_key == "${{ secrets.LUSOR_API_KEY }}"


def validate_rule_object(rule_obj: dict) -> None:
    assert isinstance(rule_obj, dict)
    for key in rule_obj:
        assert key in ALLOWED_RULE_KEYS, f"unexpected rule key: {key}"
    assert isinstance(rule_obj.get("name"), str) and rule_obj["name"].strip()
    assert isinstance(rule_obj.get("rule"), str) and rule_obj["rule"].strip()
    if "description" in rule_obj:
        assert isinstance(rule_obj["description"], str) and rule_obj["description"].strip()
    if "alwaysApply" in rule_obj:
        assert isinstance(rule_obj["alwaysApply"], bool)
    assert "InteractEngine" in rule_obj["rule"]
    assert "0-based" in rule_obj["rule"]
    assert "stale_ref" in rule_obj["rule"]
    assert "19 tools" in rule_obj["rule"]
    assert "26 tools" in rule_obj["rule"]
    assert "Multi-turn `lusor_interact`" in rule_obj["rule"]
    assert "Standalone `lusor_phone_action`" in rule_obj["rule"]
    assert "Do not pass cross-turn snapshot refs" in rule_obj["rule"]
    assert '"value": "Wi-Fi"' in rule_obj["rule"]
    assert "for `lusor_interact` and `lusor_phone_action`" not in rule_obj["rule"]


class ContinueHubSchemaTests(unittest.TestCase):
    def test_mcp_block_matches_v1_hub_block_schema(self) -> None:
        doc = yaml.safe_load((ROOT / "mcp-block.yaml").read_text(encoding="utf-8"))
        validate_base_block(doc)
        self.assertNotIn("rules", doc)
        servers = doc.get("mcpServers")
        self.assertIsInstance(servers, list)
        self.assertEqual(len(servers), 1)
        validate_http_mcp_server(servers[0])

    def test_rules_block_matches_v1_hub_block_schema(self) -> None:
        doc = yaml.safe_load((ROOT / "rules-block.yaml").read_text(encoding="utf-8"))
        validate_base_block(doc)
        self.assertNotIn("mcpServers", doc)
        rules = doc.get("rules")
        self.assertIsInstance(rules, list)
        self.assertEqual(len(rules), 1)
        validate_rule_object(rules[0])

    def test_combined_config_matches_v1_schema_and_blocks(self) -> None:
        config = yaml.safe_load((ROOT / "config.yaml").read_text(encoding="utf-8"))
        mcp_block = yaml.safe_load((ROOT / "mcp-block.yaml").read_text(encoding="utf-8"))
        rules_block = yaml.safe_load((ROOT / "rules-block.yaml").read_text(encoding="utf-8"))

        validate_base_block(config)
        self.assertEqual(config.get("mcpServers"), mcp_block.get("mcpServers"))
        self.assertEqual(config.get("rules"), rules_block.get("rules"))

    def test_no_unicode_dashes_or_hardcoded_secrets(self) -> None:
        for path in ROOT.rglob("*"):
            if path.is_file() and path.suffix in {".yaml", ".yml", ".md"}:
                text = path.read_text(encoding="utf-8")
                self.assertNotIn("\u2014", text, f"em dash found in {path.name}")
                self.assertNotIn("\u2013", text, f"en dash found in {path.name}")
                self.assertNotRegex(text, r"lusor_[A-Za-z0-9]{24,}")


if __name__ == "__main__":
    unittest.main()
