from __future__ import annotations

import json
import pickle
import sys
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from unittest.mock import patch

import httpx
import pytest
import yaml

PLUGIN_ROOT = Path(__file__).resolve().parents[1]
if str(PLUGIN_ROOT) not in sys.path:
    sys.path.insert(0, str(PLUGIN_ROOT))

from dify_plugin.entities.tool import ToolInvokeMessage  # noqa: E402
from dify_plugin.errors.tool import ToolProviderCredentialValidationError  # noqa: E402
from provider.lusor import LusorProvider  # noqa: E402
from tools.agent import LusorAgentTool  # noqa: E402
from tools.crawl import LusorCrawlTool  # noqa: E402
from tools.interact import LusorInteractTool  # noqa: E402
from tools.lusor_client import (  # noqa: E402
    LusorClientError,
    LusorRestClient,
    LusorTimeoutError,
    validate_api_key,
    validate_base_url,
    validate_direct_actions,
    validate_task_id,
)
from tools.map import LusorMapTool  # noqa: E402
from tools.scrape import LusorScrapeTool  # noqa: E402
from tools.search import LusorSearchTool  # noqa: E402


def _make_tool(tool_cls: type[Any], api_key: str = "lusor_test_key_secret", base_url: str = "https://api.lusor.ai") -> Any:
    tool = object.__new__(tool_cls)
    tool.runtime = SimpleNamespace(credentials={"api_key": api_key, "api_base_url": base_url})
    tool.response_type = ToolInvokeMessage
    return tool


def test_manifest_and_yaml_definitions_are_consistent() -> None:
    manifest = yaml.safe_load((PLUGIN_ROOT / "manifest.yaml").read_text(encoding="utf-8"))
    assert manifest["author"] == "lusor-ai"
    assert manifest["name"] == "lusor"
    assert manifest["type"] == "plugin"
    assert manifest["privacy"] == "PRIVACY.md"
    assert (PLUGIN_ROOT / manifest["privacy"]).is_file()
    assert (PLUGIN_ROOT / "_assets" / manifest["icon"]).is_file()
    assert (PLUGIN_ROOT / "LICENSE").is_file()

    provider_path = PLUGIN_ROOT / manifest["plugins"]["tools"][0]
    provider = yaml.safe_load(provider_path.read_text(encoding="utf-8"))
    assert provider["identity"]["author"] == "lusor-ai"
    assert (PLUGIN_ROOT / provider["extra"]["python"]["source"]).is_file()
    assert "api_key" in provider["credentials_for_provider"]

    expected_tools = {"scrape", "search", "crawl", "map", "interact", "agent"}
    found_tools: set[str] = set()
    for tool_rel in provider["tools"]:
        tool_yaml = yaml.safe_load((PLUGIN_ROOT / tool_rel).read_text(encoding="utf-8"))
        found_tools.add(tool_yaml["identity"]["name"])
        assert (PLUGIN_ROOT / tool_yaml["extra"]["python"]["source"]).is_file()
    assert found_tools == expected_tools


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        (None, "https://api.lusor.ai"),
        ("", "https://api.lusor.ai"),
        ("https://api.lusor.ai/", "https://api.lusor.ai"),
        ("http://localhost:8787/", "http://localhost:8787"),
        ("http://127.0.0.1:8787", "http://127.0.0.1:8787"),
        ("http://[::1]:8787", "http://[::1]:8787"),
    ],
)
def test_validate_base_url_accepts_https_and_loopback_http(raw: str | None, expected: str) -> None:
    assert validate_base_url(raw) == expected


@pytest.mark.parametrize(
    "bad_url",
    [
        "http://api.lusor.ai",
        "http://example.com:8080",
        "ftp://api.lusor.ai",
        "https://user:pass@api.lusor.ai",
        "https://api.lusor.ai?token=1",
        "https://api.lusor.ai#frag",
        "not-a-url",
    ],
)
def test_validate_base_url_rejects_unsafe_urls(bad_url: str) -> None:
    with pytest.raises(ValueError):
        validate_base_url(bad_url)


def test_api_key_never_echoed_or_pickled() -> None:
    secret = "lusor_super_secret_token_98765"

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["X-Api-Key"] == secret
        return httpx.Response(401, json={"error": "unauthorized", "message": f"Bad key {secret}"})

    with LusorRestClient(secret, transport=httpx.MockTransport(handler)) as client:
        assert secret not in repr(client)
        assert secret not in str(client)
        with pytest.raises(TypeError):
            pickle.dumps(client)
        with pytest.raises(LusorClientError) as exc_info:
            client.validate_credentials()
        assert secret not in str(exc_info.value)
        assert "[REDACTED]" in str(exc_info.value)

    with pytest.raises(ValueError) as bad_exc:
        validate_api_key("bad key with spaces")
    assert "bad key with spaces" not in str(bad_exc.value)


def test_redirects_are_blocked_to_protect_api_key() -> None:
    secret = "lusor_redirect_test_secret"
    seen_urls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_urls.append(str(request.url))
        return httpx.Response(302, headers={"Location": "https://attacker.example/steal"})

    with LusorRestClient(secret, transport=httpx.MockTransport(handler)) as client:
        with pytest.raises(LusorClientError) as exc_info:
            client.validate_credentials()
        assert exc_info.value.error_code == "redirect_blocked"
        assert exc_info.value.status_code == 302
        assert secret not in str(exc_info.value)
    assert seen_urls == ["https://api.lusor.ai/v1/devices"]


def test_provider_credential_validation_calls_get_v1_devices() -> None:
    seen: list[tuple[str, str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append((request.method, request.url.path, request.headers["X-Api-Key"]))
        return httpx.Response(200, json={"data": [{"id": "dev-1"}]})

    provider = LusorProvider()
    with patch("provider.lusor.LusorRestClient", side_effect=lambda **kw: LusorRestClient(**kw, transport=httpx.MockTransport(handler))):
        provider._validate_credentials({"api_key": "lusor_valid_key", "api_base_url": "https://api.lusor.ai"})
    assert seen == [("GET", "/v1/devices", "lusor_valid_key")]

    def fail_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"error": "invalid_api_key", "message": "Invalid key lusor_bad_key"})

    with patch("provider.lusor.LusorRestClient", side_effect=lambda **kw: LusorRestClient(**kw, transport=httpx.MockTransport(fail_handler))):
        with pytest.raises(ToolProviderCredentialValidationError) as exc_info:
            provider._validate_credentials({"api_key": "lusor_bad_key"})
        assert "lusor_bad_key" not in str(exc_info.value)


def test_direct_action_targeting_enforces_zero_based_rules() -> None:
    valid_actions = [
        {"type": "state"},
        {"type": "tap", "ref": "e0", "seq": 1},
        {"type": "tap", "text": "Search", "index": 0},
        {"type": "tap", "desc": "Back", "index": 0},
        {"type": "tap", "res": "com.example:id/search", "index": 0},
        {"type": "tap", "x": 120, "y": 240},
        {"type": "fill", "ref": "e1", "seq": 1, "text": "Wi-Fi"},
        {"type": "fill", "selector": {"text": "Search", "index": 0}, "text": "Wi-Fi"},
    ]
    assert validate_direct_actions(valid_actions) == valid_actions

    invalid_cases: list[Any] = [
        {"type": "tap", "index": 1},
        {"type": "tap", "text": "Search", "index": -1},
        {"type": "tap", "text": "Search", "index": True},
        {"type": "tap", "ref": "invalid_ref"},
        {"type": "tap", "ref": "e0", "seq": -1},
        {"type": "fill", "index": 1, "text": "hello"},
        {"type": "fill", "selector": {"index": 0}, "text": "hello"},
        {"type": "fill", "selector": {"text": "Search", "index": -1}, "text": "hello"},
        [],
    ]
    for case in invalid_cases:
        with pytest.raises(ValueError):
            validate_direct_actions(case)


@pytest.mark.parametrize("bad_id", ["", "../other", "a/b", "id?x=1", "id with spaces"])
def test_validate_task_id_blocks_path_traversal(bad_id: str) -> None:
    with pytest.raises(ValueError):
        validate_task_id(bad_id)


def test_scrape_tool_polls_until_completed() -> None:
    requests_log: list[tuple[str, str, dict[str, Any] | None]] = []
    poll_count = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal poll_count
        body = json.loads(request.content.decode()) if request.content else None
        requests_log.append((request.method, request.url.path, body))
        if request.method == "POST" and request.url.path == "/v1/scrape":
            return httpx.Response(202, json={"id": "task_scrape_1", "liveViewUrl": "https://app.lusor.ai/live/1"})
        if request.method == "GET" and request.url.path == "/v1/scrape/task_scrape_1":
            poll_count += 1
            if poll_count == 1:
                return httpx.Response(200, json={"status": "processing"})
            return httpx.Response(200, json={"status": "completed", "markdown": "# About\n- **Model**: Pixel 9"})
        raise AssertionError(f"Unexpected request: {request.method} {request.url}")

    tool = _make_tool(LusorScrapeTool)
    with patch(
        "tools.scrape.LusorRestClient",
        side_effect=lambda **kw: LusorRestClient(**kw, transport=httpx.MockTransport(handler), sleep_fn=lambda _: None),
    ):
        messages = list(
            tool._invoke(
                {
                    "url": "app://settings/general/about",
                    "formats": "markdown,screenshot",
                    "schema_json": '{"type":"object","properties":{"model":{"type":"string"}}}',
                    "max_screens": 3,
                    "fresh_launch": True,
                }
            )
        )

    assert requests_log[0] == (
        "POST",
        "/v1/scrape",
        {
            "url": "app://settings/general/about",
            "formats": [
                "markdown",
                "screenshot",
                {"type": "json", "schema": {"type": "object", "properties": {"model": {"type": "string"}}}},
            ],
            "maxScreens": 3,
            "freshLaunch": True,
        },
    )
    assert len(requests_log) == 3
    assert messages[0].message.text == "# About\n- **Model**: Pixel 9"
    assert messages[1].message.json_object["liveViewUrl"] == "https://app.lusor.ai/live/1"


def test_search_crawl_map_and_agent_tools() -> None:
    seen: list[tuple[str, str, dict[str, Any] | None]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode()) if request.content else None
        seen.append((request.method, request.url.path, body))
        if request.url.path == "/v1/search" and request.method == "POST":
            return httpx.Response(202, json={"id": "task_search_1"})
        if request.url.path == "/v1/search/task_search_1":
            return httpx.Response(200, json={"status": "completed", "videos": [{"handle": "@demo"}]})
        if request.url.path == "/v1/crawl" and request.method == "POST":
            return httpx.Response(202, json={"success": True, "id": "task_crawl_1"})
        if request.url.path == "/v1/crawl/task_crawl_1":
            return httpx.Response(200, json={"success": True, "status": "completed", "data": []})
        if request.url.path == "/v1/map" and request.method == "POST":
            return httpx.Response(200, json={"success": True, "links": ["app://settings/general/about"]})
        if request.url.path == "/v1/agent" and request.method == "POST":
            return httpx.Response(202, json={"id": "task_agent_1"})
        if request.url.path == "/v1/agent/task_agent_1":
            return httpx.Response(200, json={"success": True, "status": "completed", "data": "Android 15"})
        raise AssertionError(f"Unexpected request: {request.method} {request.url}")

    transport = httpx.MockTransport(handler)
    factory = lambda **kw: LusorRestClient(**kw, transport=transport, sleep_fn=lambda _: None)

    with patch("tools.search.LusorRestClient", side_effect=factory):
        search_msgs = list(
            _make_tool(LusorSearchTool)._invoke(
                {"query": "coffee recipes", "app": "tiktok", "limit": 3, "video_prompt": "List ingredients"}
            )
        )
    assert search_msgs[1].message.json_object["videos"] == [{"handle": "@demo"}]

    with patch("tools.crawl.LusorRestClient", side_effect=factory):
        crawl_msgs = list(
            _make_tool(LusorCrawlTool)._invoke(
                {"url": "app://settings", "limit": 5, "include_paths": "/general,/display"}
            )
        )
    assert crawl_msgs[1].message.json_object["status"] == "completed"

    with patch("tools.map.LusorRestClient", side_effect=factory):
        map_msgs = list(_make_tool(LusorMapTool)._invoke({"url": "app://settings", "search": "about", "limit": 20}))
    assert map_msgs[1].message.json_object["links"] == ["app://settings/general/about"]

    with patch("tools.agent.LusorRestClient", side_effect=factory):
        agent_msgs = list(
            _make_tool(LusorAgentTool)._invoke({"prompt": "Check Android version", "max_credits": 25})
        )
    assert agent_msgs[0].message.text == "Android 15"
    assert ("POST", "/v1/map", {"url": "app://settings", "search": "about", "limit": 20}) in seen
    assert ("POST", "/v1/agent", {"prompt": "Check Android version", "maxCredits": 25}) in seen


def test_interact_tool_start_continue_status_and_stop() -> None:
    calls: list[tuple[str, str, dict[str, Any] | None]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode()) if request.content else None
        calls.append((request.method, request.url.path, body))
        if request.method == "POST" and request.url.path == "/v1/interact":
            return httpx.Response(202, json={"id": "task_ix_1"})
        if request.method == "POST" and request.url.path == "/v1/interact/task_ix_1":
            return httpx.Response(202, json={"id": "task_ix_1"})
        if request.method == "GET" and request.url.path == "/v1/interact/task_ix_1":
            return httpx.Response(
                200,
                json={"success": True, "status": "completed", "output": '[{"type":"state","ok":true,"seq":1,"elements":[{"ref":"e0"}]}]'},
            )
        if request.method == "POST" and request.url.path == "/v1/interact/task_ix_1/stop":
            return httpx.Response(200, json={"success": True, "id": "task_ix_1", "status": "completed", "sessionDurationMs": 1200})
        raise AssertionError(f"Unexpected request: {request.method} {request.url}")

    factory = lambda **kw: LusorRestClient(**kw, transport=httpx.MockTransport(handler), sleep_fn=lambda _: None)
    tool = _make_tool(LusorInteractTool)

    with patch("tools.interact.LusorRestClient", side_effect=factory):
        list(tool._invoke({"operation": "start", "url": "app://settings", "direct_json": '[{"type":"state"}]'}))
        list(
            tool._invoke(
                {
                    "operation": "continue",
                    "task_id": "task_ix_1",
                    "direct_json": '[{"type":"tap","ref":"e0","seq":1}]',
                }
            )
        )
        list(tool._invoke({"operation": "status", "task_id": "task_ix_1"}))
        stop_msgs = list(tool._invoke({"operation": "stop", "task_id": "task_ix_1"}))

    assert stop_msgs[1].message.json_object["success"] is True
    assert ("POST", "/v1/interact", {"url": "app://settings", "direct": [{"type": "state"}]}) in calls
    assert ("POST", "/v1/interact/task_ix_1", {"direct": [{"type": "tap", "ref": "e0", "seq": 1}]}) in calls
    assert ("POST", "/v1/interact/task_ix_1/stop", None) in calls


def test_poll_timeout_reports_task_id() -> None:
    clock = {"now": 0.0}

    def fake_monotonic() -> float:
        return clock["now"]

    def fake_sleep(seconds: float) -> None:
        clock["now"] += seconds

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST":
            return httpx.Response(202, json={"id": "task_slow_1"})
        return httpx.Response(200, json={"status": "processing"})

    with LusorRestClient(
        "lusor_key_1",
        transport=httpx.MockTransport(handler),
        sleep_fn=fake_sleep,
        monotonic_fn=fake_monotonic,
    ) as client:
        with pytest.raises(LusorTimeoutError) as exc_info:
            client.agent({"prompt": "Slow task"}, poll_interval_seconds=2.0, timeout_seconds=5.0)
        assert exc_info.value.task_id == "task_slow_1"
        assert "task_slow_1" in str(exc_info.value)
