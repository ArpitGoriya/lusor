from __future__ import annotations

import json
from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from tools.lusor_client import (
    DEFAULT_TIMEOUT_SECONDS,
    LusorRestClient,
    parse_json_value,
    parse_string_list,
    validate_direct_actions,
)


def _extract_turn_payload(tool_parameters: dict[str, Any]) -> dict[str, Any]:
    prompt = str(tool_parameters.get("prompt") or "").strip()
    code = str(tool_parameters.get("code") or "").strip()
    raw_direct = tool_parameters.get("direct_json")
    direct = parse_json_value(raw_direct, "direct_json") if raw_direct not in (None, "") else None

    modes = [bool(prompt), bool(code), direct is not None]
    if sum(modes) > 1:
        raise ValueError("Pass at most one of prompt, code, or direct_json.")

    payload: dict[str, Any] = {}
    if prompt:
        payload["prompt"] = prompt
    elif code:
        payload["code"] = code
    elif direct is not None:
        payload["direct"] = validate_direct_actions(direct)

    raw_formats = tool_parameters.get("formats")
    if isinstance(raw_formats, str) and raw_formats.strip().startswith("["):
        parsed_formats = parse_json_value(raw_formats, "formats")
        if not isinstance(parsed_formats, list):
            raise ValueError("formats must be a comma-separated list or a JSON array.")
        if parsed_formats:
            payload["formats"] = parsed_formats
    else:
        formats = parse_string_list(raw_formats)
        if formats:
            payload["formats"] = formats

    if tool_parameters.get("read"):
        payload["read"] = str(tool_parameters["read"]).strip()
    if tool_parameters.get("halt_on_interruption") is True:
        payload["haltOnInterruption"] = True

    return payload


class LusorInteractTool(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        operation = str(tool_parameters.get("operation") or "start").strip().lower()
        task_id = str(tool_parameters.get("task_id") or "").strip()
        wait = bool(tool_parameters.get("wait", True))
        timeout_seconds = float(tool_parameters.get("timeout_seconds") or DEFAULT_TIMEOUT_SECONDS)

        with LusorRestClient(
            api_key=self.runtime.credentials.get("api_key"),
            base_url=self.runtime.credentials.get("api_base_url"),
        ) as client:
            if operation == "stop":
                if not task_id:
                    raise ValueError("task_id is required when operation is 'stop'.")
                result = client.interact_stop(task_id)
            elif operation == "status":
                if not task_id:
                    raise ValueError("task_id is required when operation is 'status'.")
                result = client.interact_status(task_id)
            elif operation == "continue":
                if not task_id:
                    raise ValueError("task_id is required when operation is 'continue'.")
                payload = _extract_turn_payload(tool_parameters)
                if not any(key in payload for key in ("prompt", "code", "direct")):
                    raise ValueError("Pass one of prompt, code, or direct_json when operation is 'continue'.")
                result = client.interact_continue(task_id, payload, wait=wait, timeout_seconds=timeout_seconds)
            elif operation == "start":
                payload = _extract_turn_payload(tool_parameters)
                url = str(tool_parameters.get("url") or "").strip()
                if url:
                    payload["url"] = url
                if "url" not in payload and "direct" not in payload:
                    raise ValueError("Provide url or direct_json when operation is 'start'.")
                if tool_parameters.get("device"):
                    payload["device"] = str(tool_parameters["device"]).strip()
                if tool_parameters.get("fresh_launch") is True:
                    payload["freshLaunch"] = True
                result = client.interact_start(payload, wait=wait, timeout_seconds=timeout_seconds)
            else:
                raise ValueError("operation must be one of 'start', 'continue', 'status', or 'stop'.")

        output = result.get("output")
        if isinstance(output, str) and output:
            yield self.create_text_message(output)
        else:
            yield self.create_text_message(json.dumps(result, ensure_ascii=False))
        yield self.create_json_message(result)
