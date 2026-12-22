import json
import re
import unittest
from pathlib import Path
from urllib.parse import urlparse

import yaml

ROOT = Path(__file__).resolve().parent.parent
ALLOWED_GROUPS = {"read", "edit", "browser", "command", "mcp", "modes"}
SLUG_RE = re.compile(r"^[a-zA-Z0-9-]+$")
PLACEHOLDER_RE = re.compile(r"\{\{([a-zA-Z0-9_]+)\}\}")


def is_valid_https_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme == "https" and bool(parsed.netloc)


class RooCodeMarketplaceSchemaTests(unittest.TestCase):
    def test_marketplace_mcp_entry_matches_schema(self) -> None:
        item = yaml.safe_load((ROOT / "marketplace-mcp.yaml").read_text(encoding="utf-8"))
        self.assertIsInstance(item, dict)
        for field in ("id", "name", "description", "url"):
            self.assertIsInstance(item.get(field), str)
            self.assertTrue(item[field].strip(), f"{field} must be non-empty")

        self.assertEqual(item["id"], "lusor")
        self.assertTrue(is_valid_https_url(item["url"]))
        if "authorUrl" in item:
            self.assertTrue(is_valid_https_url(item["authorUrl"]))
        if "tags" in item:
            self.assertIsInstance(item["tags"], list)
            self.assertTrue(all(isinstance(t, str) and t for t in item["tags"]))

        methods = item.get("content")
        self.assertIsInstance(methods, list)
        self.assertEqual(len(methods), 2)

        seen_names = set()
        for method in methods:
            self.assertIsInstance(method, dict)
            name = method.get("name")
            self.assertIsInstance(name, str)
            self.assertTrue(name.strip())
            self.assertNotIn(name, seen_names)
            seen_names.add(name)

            raw_content = method.get("content")
            self.assertIsInstance(raw_content, str)
            parsed_cfg = json.loads(raw_content)
            self.assertEqual(parsed_cfg.get("type"), "streamable-http")
            self.assertEqual(parsed_cfg.get("url"), "https://mcp.lusor.ai/mcp")

            placeholders = set(PLACEHOLDER_RE.findall(raw_content))
            params = method.get("parameters", [])
            self.assertIsInstance(params, list)
            param_keys = set()
            for param in params:
                self.assertIsInstance(param.get("name"), str)
                self.assertTrue(param["name"].strip())
                self.assertIsInstance(param.get("key"), str)
                self.assertTrue(param["key"].strip())
                if "optional" in param:
                    self.assertIsInstance(param["optional"], bool)
                param_keys.add(param["key"])
            self.assertEqual(placeholders, param_keys)

    def test_marketplace_mode_entry_and_roomodes_match_schema(self) -> None:
        item = yaml.safe_load((ROOT / "marketplace-mode.yaml").read_text(encoding="utf-8"))
        self.assertIsInstance(item, dict)
        self.assertEqual(item.get("id"), "lusor-mobile-agent")
        self.assertTrue(item.get("name"))
        self.assertTrue(item.get("description"))
        self.assertTrue(is_valid_https_url(item["authorUrl"]))

        embedded_yaml = item.get("content")
        self.assertIsInstance(embedded_yaml, str)
        embedded_modes = yaml.safe_load(embedded_yaml)
        standalone_modes = yaml.safe_load((ROOT / "roomodes.yaml").read_text(encoding="utf-8"))
        self.assertEqual(embedded_modes, standalone_modes)

        custom_modes = embedded_modes.get("customModes")
        self.assertIsInstance(custom_modes, list)
        self.assertEqual(len(custom_modes), 1)
        mode = custom_modes[0]
        self.assertRegex(mode["slug"], SLUG_RE)
        self.assertEqual(mode["slug"], "lusor-mobile-agent")
        self.assertTrue(mode["name"].strip())
        self.assertTrue(mode["roleDefinition"].strip())
        self.assertIn("InteractEngine", mode["roleDefinition"])
        self.assertIn("0-based", mode["roleDefinition"])
        self.assertIn("stale_ref", mode["customInstructions"])
        self.assertIn("19 tools", mode["customInstructions"])
        self.assertIn("26 tools", mode["customInstructions"])
        self.assertIn("Multi-turn `lusor_interact`", mode["customInstructions"])
        self.assertIn("Standalone `lusor_phone_action`", mode["customInstructions"])
        self.assertIn("Do not pass cross-turn snapshot refs", mode["customInstructions"])
        self.assertIn('"value": "Wi-Fi"', mode["customInstructions"])
        self.assertNotIn("for `lusor_interact` and `lusor_phone_action`", mode["customInstructions"])

        groups = mode.get("groups")
        self.assertIsInstance(groups, list)
        self.assertIn("mcp", groups)
        for entry in groups:
            if isinstance(entry, str):
                self.assertIn(entry, ALLOWED_GROUPS)
            else:
                self.assertIsInstance(entry, list)
                self.assertEqual(len(entry), 2)
                self.assertIn(entry[0], ALLOWED_GROUPS)

    def test_standalone_mcp_json_matches_roo_schema(self) -> None:
        cfg = json.loads((ROOT / "mcp.json").read_text(encoding="utf-8"))
        server = cfg["mcpServers"]["lusor"]
        self.assertEqual(server["type"], "streamable-http")
        self.assertEqual(server["url"], "https://mcp.lusor.ai/mcp")
        self.assertNotIn("headers", server)

    def test_readme_documents_direct_import_without_active_marketplace_claim(self) -> None:
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("RooCodeInc/Roo-Code#12326", readme)
        self.assertIn("mcp_settings.json", readme)
        self.assertIn(".roomodes", readme)
        self.assertNotIn("RooCodeInc/Roo-Code-Marketplace", readme)
        self.assertNotIn("# Lusor Package for Roo Code Marketplace", readme)
        self.assertIn("Standalone `lusor_phone_action`", readme)
        self.assertIn("Multi-turn `lusor_interact`", readme)

    def test_no_unicode_dashes_or_hardcoded_secrets(self) -> None:
        for path in ROOT.rglob("*"):
            if path.is_file() and path.suffix in {".yaml", ".yml", ".json", ".md"}:
                text = path.read_text(encoding="utf-8")
                self.assertNotIn("\u2014", text, f"em dash found in {path.name}")
                self.assertNotIn("\u2013", text, f"en dash found in {path.name}")
                self.assertNotRegex(text, r"lusor_[A-Za-z0-9]{24,}")


if __name__ == "__main__":
    unittest.main()
