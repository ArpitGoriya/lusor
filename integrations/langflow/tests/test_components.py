from __future__ import annotations

import json
import pickle
from typing import Any

import httpx
import pytest

from lusor_langflow import (
    LusorAgentComponent,
    LusorClientError,
    LusorCrawlComponent,
    LusorInteractComponent,
    LusorMapComponent,
    LusorRestClient,
    LusorScrapeComponent,
    LusorSearchComponent,
    validate_base_url,
    validate_direct_actions,
)


def _make_transport(handler: Any) -> tuple[httpx.MockTransport, list[httpx.Request]]:
    requests: list[httpx.Request] = []

    def _wrapped(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return handler(request)

    return httpx.MockTransport(_wrapped), requests


def test_validate_base_url_enforces_https_and_strict_loopback() -> None:
    assert validate_base_url(None) == "https://api.lusor.ai"
    assert validate_base_url("https://api.lusor.ai/") == "https://api.lusor.ai"
    assert validate_base_url("http://localhost:8787/") == "http://localhost:8787"
    assert validate_base_url("http://127.0.0.1:8787") == "http://127.0.0.1:8787"
    assert validate_base_url("http://[::1]:8787") == "http://[::1]:8787"

    invalid_urls = [
        "http://api.lusor.ai",
        "http://127.0.0.2:8787",
        "ftp://api.lusor.ai",
        "https://user:pass@api.lusor.ai",
        "https://@api.lusor.ai",
        "https://api.lusor.ai/@v1",
        "https://api.lusor.ai/user@host",
        "http://localhost:8787/@test",
        "https://api.lusor.ai?foo=bar",
        "https://api.lusor.ai#frag",
        "https://api.lusor.ai?",
        "https://api.lusor.ai#",
        "https://api.lusor.ai/?",
        "https://api.lusor.ai/#",
    ]
    for bad in invalid_urls:
        with pytest.raises(ValueError):
            validate_base_url(bad)


def test_client_blocks_redirects_and_redacts_secrets() -> None:
    secret = "lusor_sk_langflow_secret_token"

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/me":
            return httpx.Response(302, headers={"Location": "https://evil.example/leak"})
        return httpx.Response(
            401,
            json={"error": f"unauthorized:{secret}", "message": f"Invalid key {secret}"},
        )

    transport, requests = _make_transport(handler)
    with LusorRestClient(api_key=secret, transport=transport) as client:
        assert secret not in repr(client)
        assert secret not in str(client)
        with pytest.raises(TypeError):
            pickle.dumps(client)

        with pytest.raises(LusorClientError) as exc_info:
            client.verify_credentials()
        assert exc_info.value.error_code == "redirect_blocked"
        assert exc_info.value.status_code == 302
        assert secret not in str(exc_info.value)

        with pytest.raises(LusorClientError) as auth_exc:
            client.list_phones()
        assert secret not in str(auth_exc.value)
        assert "[REDACTED]" in str(auth_exc.value)
        assert auth_exc.value.error_code is not None
        assert secret not in auth_exc.value.error_code
        assert auth_exc.value.error_code == "unauthorized:[REDACTED]"

    assert len(requests) == 2
    assert requests[0].headers["X-Api-Key"] == secret


def test_validate_direct_actions_enforces_zero_based_targeting() -> None:
    assert validate_direct_actions({"type": "tap", "ref": "e0", "seq": 1}) == {
        "type": "tap",
        "ref": "e0",
        "seq": 1,
    }
    assert validate_direct_actions({"type": "tap", "text": "Wi-Fi", "index": 0}) == {
        "type": "tap",
        "text": "Wi-Fi",
        "index": 0,
    }
    assert validate_direct_actions({"type": "tap", "x": 120, "y": 240}) == {
        "type": "tap",
        "x": 120,
        "y": 240,
    }

    assert validate_direct_actions(
        {"type": "fill", "selector": {"text": "Search", "index": 0}, "text": "hello"}
    ) == {"type": "fill", "selector": {"text": "Search", "index": 0}, "text": "hello"}

    with pytest.raises(ValueError, match="bare index"):
        validate_direct_actions({"type": "tap", "index": 1})
    with pytest.raises(ValueError, match="bare index"):
        validate_direct_actions({"type": "fill", "index": 1, "text": "hello"})
    with pytest.raises(ValueError, match=r"Top-level fill\.index"):
        validate_direct_actions(
            {"type": "fill", "index": 0, "selector": {"text": "Search"}, "text": "hello"}
        )
    with pytest.raises(ValueError, match="0-based"):
        validate_direct_actions({"type": "tap", "text": "OK", "index": -1})


def test_all_six_components_expose_tool_mode_and_execute_endpoints() -> None:
    secret = "lusor_sk_component_test"

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        method = request.method
        if method == "POST" and path == "/v1/scrape":
            return httpx.Response(202, json={"id": "scr_1"})
        if method == "GET" and path == "/v1/scrape/scr_1":
            return httpx.Response(200, json={"id": "scr_1", "status": "completed", "data": {"markdown": "# About"}})
        if method == "POST" and path == "/v1/search":
            return httpx.Response(202, json={"id": "sea_1"})
        if method == "GET" and path == "/v1/search/sea_1":
            return httpx.Response(200, json={"id": "sea_1", "status": "completed", "data": []})
        if method == "POST" and path == "/v1/crawl":
            return httpx.Response(202, json={"id": "crw_1"})
        if method == "GET" and path == "/v1/crawl/crw_1":
            return httpx.Response(200, json={"id": "crw_1", "status": "completed", "data": []})
        if method == "POST" and path == "/v1/map":
            return httpx.Response(200, json={"links": ["app://settings/about"]})
        if method == "POST" and path == "/v1/interact":
            return httpx.Response(202, json={"id": "int_1"})
        if method == "POST" and path == "/v1/interact/int_1":
            return httpx.Response(202, json={"id": "int_1"})
        if method == "GET" and path == "/v1/interact/int_1":
            return httpx.Response(200, json={"id": "int_1", "status": "completed", "screen": {"seq": 1, "elements": []}})
        if method == "POST" and path == "/v1/interact/int_1/stop":
            return httpx.Response(200, json={"status": "stopped"})
        if method == "POST" and path == "/v1/agent":
            return httpx.Response(202, json={"id": "agt_1"})
        if method == "GET" and path == "/v1/agent/agt_1":
            return httpx.Response(200, json={"id": "agt_1", "status": "completed", "data": "done"})
        if method == "POST" and path == "/v1/sessions/agt_1/stop":
            return httpx.Response(200, json={"status": "stopped"})
        return httpx.Response(404, json={"error": "not_found"})

    transport, requests = _make_transport(handler)
    no_sleep = lambda _: None

    for cls in (
        LusorScrapeComponent,
        LusorSearchComponent,
        LusorInteractComponent,
        LusorAgentComponent,
        LusorMapComponent,
        LusorCrawlComponent,
    ):
        assert cls.tool_mode is True
        api_inputs = [inp for inp in cls.inputs if inp.name == "api_key"]
        assert len(api_inputs) == 1
        assert api_inputs[0].__class__.__name__ == "SecretStrInput"

    scrape_comp = LusorScrapeComponent(
        api_key=secret,
        url="app://settings/about",
        formats_json='["markdown"]',
        transport=transport,
        sleep_fn=no_sleep,
    )
    assert secret not in repr(scrape_comp)
    assert scrape_comp.run_scrape().data["status"] == "completed"

    search_comp = LusorSearchComponent(
        api_key=secret,
        query="espresso",
        app="tiktok",
        limit=2,
        transport=transport,
        sleep_fn=no_sleep,
    )
    assert search_comp.run_search().data["status"] == "completed"

    map_comp = LusorMapComponent(
        api_key=secret,
        url="app://settings",
        transport=transport,
    )
    assert map_comp.run_map().data["links"] == ["app://settings/about"]

    crawl_comp = LusorCrawlComponent(
        api_key=secret,
        url="app://settings",
        limit=3,
        include_paths="general,about",
        transport=transport,
        sleep_fn=no_sleep,
    )
    assert crawl_comp.run_crawl().data["status"] == "completed"

    interact_comp = LusorInteractComponent(
        api_key=secret,
        operation="start",
        url="app://settings",
        direct_json=json.dumps({"type": "tap", "ref": "e0", "seq": 1}),
        transport=transport,
        sleep_fn=no_sleep,
    )
    assert interact_comp.run_interact().data["status"] == "completed"

    interact_stop = LusorInteractComponent(
        api_key=secret,
        operation="stop",
        task_id="int_1",
        transport=transport,
    )
    assert interact_stop.run_interact().data["status"] == "stopped"

    agent_comp = LusorAgentComponent(
        api_key=secret,
        operation="run",
        prompt="Read phone battery level",
        max_credits=25,
        transport=transport,
        sleep_fn=no_sleep,
    )
    assert agent_comp.run_agent().data["data"] == "done"

    agent_stop = LusorAgentComponent(
        api_key=secret,
        operation="stop",
        task_id="agt_1",
        transport=transport,
    )
    assert agent_stop.run_agent().data["status"] == "stopped"

    before_bad = len(requests)
    bad_interact = LusorInteractComponent(
        api_key=secret,
        operation="start",
        direct_json=json.dumps({"type": "tap", "index": 1}),
        transport=transport,
    )
    with pytest.raises(ValueError, match="bare index"):
        bad_interact.run_interact()
    assert len(requests) == before_bad
