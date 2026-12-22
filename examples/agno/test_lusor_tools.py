from __future__ import annotations

import json
import pickle
from typing import Any

import httpx
import pytest

from lusor_tools import (
    LusorClientError,
    LusorRestClient,
    LusorTimeoutError,
    LusorTools,
    create_lusor_mcp_tools,
    validate_api_key,
    validate_base_url,
    validate_direct_actions,
    validate_task_id,
)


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
        "https://@api.lusor.ai",
        "https://api.lusor.ai/@v1",
        "https://api.lusor.ai/user@host",
        "http://localhost:8787/@test",
        "https://api.lusor.ai?token=1",
        "https://api.lusor.ai?",
        "https://api.lusor.ai#frag",
        "https://api.lusor.ai#",
        "http://localhost:8787?",
        "http://127.0.0.1:8787#",
        "not-a-url",
    ],
)
def test_validate_base_url_rejects_unsafe_urls(bad_url: str) -> None:
    with pytest.raises(ValueError):
        validate_base_url(bad_url)


def test_redirects_blocked_and_key_redacted() -> None:
    dummy_key = "example_key_for_unit_test"
    seen_urls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_urls.append(str(request.url))
        if request.url.path == "/v1/devices":
            return httpx.Response(302, headers={"Location": "https://evil.example/steal"})
        return httpx.Response(
            401,
            json={"error": f"unauthorized:{dummy_key}", "message": f"Denied {dummy_key}"},
        )

    with LusorRestClient(dummy_key, transport=httpx.MockTransport(handler)) as client:
        assert dummy_key not in repr(client)
        assert dummy_key not in str(client)
        with pytest.raises(TypeError):
            pickle.dumps(client)

        with pytest.raises(LusorClientError) as redirect_exc:
            client.list_devices()
        assert redirect_exc.value.error_code == "redirect_blocked"
        assert redirect_exc.value.status_code == 302
        assert dummy_key not in str(redirect_exc.value)

        with pytest.raises(LusorClientError) as err_exc:
            client.map_app({"url": "app://settings"})
        assert dummy_key not in str(err_exc.value)
        assert "[REDACTED]" in str(err_exc.value)
        assert err_exc.value.error_code == "unauthorized:[REDACTED]"
        assert dummy_key not in err_exc.value.error_code

    assert seen_urls == ["https://api.lusor.ai/v1/devices", "https://api.lusor.ai/v1/map"]
    with pytest.raises(ValueError) as key_exc:
        validate_api_key("bad\tkey")
    assert "bad\tkey" not in str(key_exc.value)


def test_zero_based_targeting_and_bare_index_rejected_before_http() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        return httpx.Response(200, json={"status": "completed"})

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

    with LusorRestClient("lusor_key_test", transport=httpx.MockTransport(handler)) as client:
        toolkit = LusorTools(client)
        for bad_action in (
            {"type": "tap", "index": 1},
            {"type": "tap", "index": 0},
            {"type": "tap", "text": "Search", "index": -1},
            {"type": "tap", "text": "Search", "index": True},
            {"type": "tap", "ref": "bad"},
            {"type": "fill", "index": 1, "text": "Wi-Fi"},
            {"type": "fill", "index": 0, "selector": {"text": "Search"}, "text": "Wi-Fi"},
            {"type": "fill", "selector": {"index": 0}, "text": "Wi-Fi"},
        ):
            with pytest.raises(ValueError):
                toolkit.lusor_interact(operation="start", url="app://settings", direct=bad_action)

    assert calls == []


def test_canonical_endpoints_and_agno_toolkit_wiring() -> None:
    seen: list[tuple[str, str, dict[str, Any] | None]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode()) if request.content else None
        seen.append((request.method, request.url.path, body))
        if request.url.path == "/v1/devices":
            return httpx.Response(200, json={"data": [{"id": "dev-1"}]})
        if request.url.path == "/v1/scrape" and request.method == "POST":
            return httpx.Response(202, json={"id": "task_scrape_1"})
        if request.url.path == "/v1/scrape/task_scrape_1":
            return httpx.Response(200, json={"status": "completed", "markdown": "# About"})
        if request.url.path == "/v1/search" and request.method == "POST":
            return httpx.Response(202, json={"id": "task_search_1"})
        if request.url.path == "/v1/search/task_search_1":
            return httpx.Response(200, json={"status": "completed", "videos": []})
        if request.url.path == "/v1/crawl" and request.method == "POST":
            return httpx.Response(202, json={"id": "task_crawl_1"})
        if request.url.path == "/v1/crawl/task_crawl_1":
            return httpx.Response(200, json={"status": "completed", "data": []})
        if request.url.path == "/v1/map":
            return httpx.Response(200, json={"links": ["app://settings/general/about"]})
        if request.url.path == "/v1/agent" and request.method == "POST":
            return httpx.Response(202, json={"id": "task_agent_1"})
        if request.url.path == "/v1/agent/task_agent_1":
            return httpx.Response(200, json={"status": "completed", "data": "Android 15"})
        if request.url.path == "/v1/interact" and request.method == "POST":
            return httpx.Response(202, json={"id": "task_ix_1"})
        if request.url.path == "/v1/interact/task_ix_1" and request.method == "POST":
            return httpx.Response(202, json={"id": "task_ix_1"})
        if request.url.path == "/v1/interact/task_ix_1" and request.method == "GET":
            return httpx.Response(200, json={"status": "completed", "output": "ok"})
        if request.url.path == "/v1/interact/task_ix_1/stop" and request.method == "POST":
            return httpx.Response(200, json={"success": True, "id": "task_ix_1"})
        raise AssertionError(f"Unexpected request: {request.method} {request.url}")

    with LusorRestClient("lusor_live_test_key", transport=httpx.MockTransport(handler), sleep_fn=lambda _: None) as client:
        toolkit = LusorTools(client, default_device="dev-1")
        assert len(toolkit.functions) == 7
        assert set(toolkit.functions) == {
            "lusor_list_devices",
            "lusor_scrape",
            "lusor_search",
            "lusor_crawl",
            "lusor_map",
            "lusor_agent",
            "lusor_interact",
        }

        assert json.loads(toolkit.lusor_list_devices())["data"][0]["id"] == "dev-1"
        assert json.loads(toolkit.lusor_scrape(url="app://settings/general/about"))["markdown"] == "# About"
        assert json.loads(toolkit.lusor_search(query="coffee", app="tiktok"))["status"] == "completed"
        assert json.loads(toolkit.lusor_crawl(url="app://settings", limit=3))["status"] == "completed"
        assert json.loads(toolkit.lusor_map(url="app://settings"))["links"] == ["app://settings/general/about"]
        assert json.loads(toolkit.lusor_agent(prompt="Check OS version"))["data"] == "Android 15"
        toolkit.lusor_interact(operation="start", url="app://settings", direct=[{"type": "state"}])
        toolkit.lusor_interact(
            operation="continue", task_id="task_ix_1", direct=[{"type": "tap", "ref": "e0", "seq": 1}]
        )
        toolkit.lusor_interact(operation="status", task_id="task_ix_1")
        assert json.loads(toolkit.lusor_interact(operation="stop", task_id="task_ix_1"))["success"] is True

    assert ("POST", "/v1/interact/task_ix_1/stop", None) in seen
    assert all(method != "DELETE" for method, _, _ in seen)


def test_agno_mcp_tools_wiring() -> None:
    captured: dict[str, Any] = {}

    class FakeMCPTools:
        def __init__(self, *, url: str, transport: str, headers: dict[str, str]) -> None:
            captured["url"] = url
            captured["transport"] = transport
            captured["headers"] = headers

    create_lusor_mcp_tools("lusor_key_agno", mcp_tools_cls=FakeMCPTools)
    assert captured == {
        "url": "https://mcp.lusor.ai/mcp",
        "transport": "streamable-http",
        "headers": {"Authorization": "Bearer lusor_key_agno"},
    }
    with pytest.raises(ValueError):
        create_lusor_mcp_tools("lusor_key_agno", mcp_url="http://mcp.lusor.ai/mcp", mcp_tools_cls=FakeMCPTools)


def test_task_id_validation_and_timeout() -> None:
    for bad_id in ("", "../other", "a/b", "id?x=1", "id with space"):
        with pytest.raises(ValueError):
            validate_task_id(bad_id)

    clock = {"now": 0.0}

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST":
            return httpx.Response(202, json={"id": "task_slow_agno"})
        return httpx.Response(200, json={"status": "processing"})

    with LusorRestClient(
        "lusor_key_1",
        transport=httpx.MockTransport(handler),
        sleep_fn=lambda s: clock.__setitem__("now", clock["now"] + s),
        monotonic_fn=lambda: clock["now"],
    ) as client:
        with pytest.raises(LusorTimeoutError) as exc_info:
            client.agent({"prompt": "Slow task"}, poll_interval_seconds=2.0, timeout_seconds=5.0)
        assert exc_info.value.task_id == "task_slow_agno"
