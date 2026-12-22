from __future__ import annotations

import json
from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from tools.lusor_client import LusorRestClient, parse_string_list


class LusorCrawlTool(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        url = str(tool_parameters.get("url") or "").strip()
        if not url:
            raise ValueError("url is required.")

        payload: dict[str, Any] = {"url": url}
        if tool_parameters.get("limit") not in (None, ""):
            payload["limit"] = int(tool_parameters["limit"])
        if tool_parameters.get("max_discovery_depth") not in (None, ""):
            payload["maxDiscoveryDepth"] = int(tool_parameters["max_discovery_depth"])

        include_paths = parse_string_list(tool_parameters.get("include_paths"))
        if include_paths:
            payload["includePaths"] = include_paths
        exclude_paths = parse_string_list(tool_parameters.get("exclude_paths"))
        if exclude_paths:
            payload["excludePaths"] = exclude_paths

        if tool_parameters.get("halt_on_interruption") is True:
            payload["haltOnInterruption"] = True
        if tool_parameters.get("fresh_launch") is True:
            payload["freshLaunch"] = True
        if tool_parameters.get("read"):
            payload["read"] = str(tool_parameters["read"]).strip()
        if tool_parameters.get("device"):
            payload["device"] = str(tool_parameters["device"]).strip()

        wait = bool(tool_parameters.get("wait", True))
        timeout_seconds = float(tool_parameters.get("timeout_seconds") or 180.0)

        with LusorRestClient(
            api_key=self.runtime.credentials.get("api_key"),
            base_url=self.runtime.credentials.get("api_base_url"),
        ) as client:
            result = client.crawl(payload, wait=wait, timeout_seconds=timeout_seconds)

        yield self.create_text_message(json.dumps(result, ensure_ascii=False))
        yield self.create_json_message(result)
