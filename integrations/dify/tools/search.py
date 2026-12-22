from __future__ import annotations

import json
from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from tools.lusor_client import DEFAULT_TIMEOUT_SECONDS, LusorRestClient, parse_json_object


class LusorSearchTool(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        query = str(tool_parameters.get("query") or "").strip()
        app = str(tool_parameters.get("app") or "").strip()
        if not query:
            raise ValueError("query is required.")
        if not app:
            raise ValueError("app is required.")

        payload: dict[str, Any] = {"query": query, "app": app}
        if tool_parameters.get("limit") not in (None, ""):
            payload["limit"] = int(tool_parameters["limit"])
        if tool_parameters.get("max_seconds_per_video") not in (None, ""):
            payload["maxSecondsPerVideo"] = int(tool_parameters["max_seconds_per_video"])
        if tool_parameters.get("capture_captions") is not None:
            payload["captureCaptions"] = bool(tool_parameters["capture_captions"])
        if tool_parameters.get("device"):
            payload["device"] = str(tool_parameters["device"]).strip()

        video_prompt = str(tool_parameters.get("video_prompt") or "").strip()
        schema = parse_json_object(tool_parameters.get("schema_json"), "schema_json")
        if video_prompt or schema is not None:
            fmt: dict[str, Any] = {"type": "video"}
            if video_prompt:
                fmt["prompt"] = video_prompt
            if schema is not None:
                fmt["schema"] = schema
            payload["format"] = fmt

        wait = bool(tool_parameters.get("wait", True))
        timeout_seconds = float(tool_parameters.get("timeout_seconds") or DEFAULT_TIMEOUT_SECONDS)

        with LusorRestClient(
            api_key=self.runtime.credentials.get("api_key"),
            base_url=self.runtime.credentials.get("api_base_url"),
        ) as client:
            result = client.search(payload, wait=wait, timeout_seconds=timeout_seconds)

        yield self.create_text_message(json.dumps(result, ensure_ascii=False))
        yield self.create_json_message(result)
