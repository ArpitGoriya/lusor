from __future__ import annotations

import json
from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from tools.lusor_client import LusorRestClient, parse_json_object


class LusorAgentTool(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        prompt = str(tool_parameters.get("prompt") or "").strip()
        if not prompt:
            raise ValueError("prompt is required.")

        payload: dict[str, Any] = {"prompt": prompt}
        schema = parse_json_object(tool_parameters.get("schema_json"), "schema_json")
        if schema is not None:
            payload["schema"] = schema
        if tool_parameters.get("device"):
            payload["device"] = str(tool_parameters["device"]).strip()
        if tool_parameters.get("max_credits") not in (None, ""):
            payload["maxCredits"] = int(tool_parameters["max_credits"])
        if tool_parameters.get("read"):
            payload["read"] = str(tool_parameters["read"]).strip()

        wait = bool(tool_parameters.get("wait", True))
        timeout_seconds = float(tool_parameters.get("timeout_seconds") or 180.0)

        with LusorRestClient(
            api_key=self.runtime.credentials.get("api_key"),
            base_url=self.runtime.credentials.get("api_base_url"),
        ) as client:
            result = client.agent(payload, wait=wait, timeout_seconds=timeout_seconds)

        data = result.get("data")
        if isinstance(data, str) and data:
            yield self.create_text_message(data)
        else:
            yield self.create_text_message(json.dumps(result, ensure_ascii=False))
        yield self.create_json_message(result)
