from __future__ import annotations

import json
from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from tools.lusor_client import (
    DEFAULT_TIMEOUT_SECONDS,
    LusorRestClient,
    parse_json_object,
    parse_json_value,
    parse_string_list,
)


def _build_formats(raw_formats: Any, schema_json: Any) -> list[Any] | None:
    formats: list[Any] = []
    if isinstance(raw_formats, str) and raw_formats.strip().startswith("["):
        parsed = parse_json_value(raw_formats, "formats")
        if not isinstance(parsed, list):
            raise ValueError("formats must be a comma-separated list or a JSON array.")
        formats.extend(parsed)
    else:
        parsed_list = parse_string_list(raw_formats)
        if parsed_list:
            formats.extend(parsed_list)

    schema = parse_json_object(schema_json, "schema_json")
    if schema is not None:
        formats = [item for item in formats if item != "json"]
        formats.append({"type": "json", "schema": schema})

    return formats or None


class LusorScrapeTool(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        url = str(tool_parameters.get("url") or "").strip()
        if not url:
            raise ValueError("url is required.")

        payload: dict[str, Any] = {"url": url}
        formats = _build_formats(tool_parameters.get("formats"), tool_parameters.get("schema_json"))
        if formats:
            payload["formats"] = formats
        if tool_parameters.get("app"):
            payload["app"] = str(tool_parameters["app"]).strip()
        if tool_parameters.get("device"):
            payload["device"] = str(tool_parameters["device"]).strip()
        if tool_parameters.get("read"):
            payload["read"] = str(tool_parameters["read"]).strip()
        if tool_parameters.get("max_screens") not in (None, ""):
            payload["maxScreens"] = int(tool_parameters["max_screens"])
        if tool_parameters.get("fresh_launch") is True:
            payload["freshLaunch"] = True

        wait = bool(tool_parameters.get("wait", True))
        timeout_seconds = float(tool_parameters.get("timeout_seconds") or DEFAULT_TIMEOUT_SECONDS)

        with LusorRestClient(
            api_key=self.runtime.credentials.get("api_key"),
            base_url=self.runtime.credentials.get("api_base_url"),
        ) as client:
            result = client.scrape(payload, wait=wait, timeout_seconds=timeout_seconds)

        markdown = result.get("markdown")
        if isinstance(markdown, str) and markdown:
            yield self.create_text_message(markdown)
        else:
            yield self.create_text_message(json.dumps(result, ensure_ascii=False))
        yield self.create_json_message(result)
