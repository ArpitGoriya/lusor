from __future__ import annotations

import json
from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from tools.lusor_client import LusorRestClient


class LusorMapTool(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        url = str(tool_parameters.get("url") or "").strip()
        if not url:
            raise ValueError("url is required.")

        payload: dict[str, Any] = {"url": url}
        if tool_parameters.get("search"):
            payload["search"] = str(tool_parameters["search"]).strip()
        if tool_parameters.get("limit") not in (None, ""):
            payload["limit"] = int(tool_parameters["limit"])
        if tool_parameters.get("device"):
            payload["device"] = str(tool_parameters["device"]).strip()

        with LusorRestClient(
            api_key=self.runtime.credentials.get("api_key"),
            base_url=self.runtime.credentials.get("api_base_url"),
        ) as client:
            result = client.map_app(payload)

        yield self.create_text_message(json.dumps(result, ensure_ascii=False))
        yield self.create_json_message(result)
