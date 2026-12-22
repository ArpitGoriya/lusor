from __future__ import annotations

import math
import os
import re
import time
from collections.abc import Callable
from typing import Any
from urllib.parse import urlsplit

import httpx

DEFAULT_BASE_URL = "https://api.lusor.ai"
DEFAULT_POLL_INTERVAL_SECONDS = 2.0
DEFAULT_TIMEOUT_SECONDS = 180.0
MAX_TIMEOUT_SECONDS = 900.0

STANDARD_TERMINAL_STATUSES = frozenset({"completed", "failed", "cancelled"})
AGENT_TERMINAL_STATUSES = frozenset({"completed", "failed", "cancelled", "awaiting_human"})

_LOOPBACK_HOSTS = frozenset({"localhost", "127.0.0.1", "::1", "[::1]"})
_TASK_ID_RE = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")
_REF_RE = re.compile(r"^@?(?:s(?:0|[1-9][0-9]*):)?e(?:0|[1-9][0-9]*)$")
_CONTROL_OR_SPACE_RE = re.compile(r"[\s\x00-\x1f\x7f]")
_HEADER_SECRET_RE = re.compile(r"(x-api-key\s*[:=]\s*)([^\s\"',;]+)", re.IGNORECASE)
_BEARER_SECRET_RE = re.compile(r"(authorization\s*[:=]\s*bearer\s+)([^\s\"',;]+)", re.IGNORECASE)

_ALLOWED_DIRECT_TYPES = frozenset(
    {
        "tap",
        "fill",
        "swipe",
        "type",
        "key",
        "clear",
        "back",
        "home",
        "recent",
        "openApp",
        "stopApp",
        "openUrl",
        "setClipboard",
        "wait",
        "screenshot",
        "state",
    }
)


class LusorClientError(RuntimeError):
    """Error raised when a Lusor API call fails."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int | None = None,
        error_code: str | None = None,
        task_id: str | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.task_id = task_id


class LusorTimeoutError(LusorClientError):
    """Error raised when polling a Lusor task exceeds its timeout."""


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _is_finite_non_negative_number(value: Any) -> bool:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    return math.isfinite(float(value)) and float(value) >= 0.0


def validate_base_url(base_url: str | None) -> str:
    """Validate that the Lusor API base URL uses HTTPS or strict loopback HTTP without credentials."""
    if base_url is None:
        return DEFAULT_BASE_URL
    if not isinstance(base_url, str):
        raise ValueError("Lusor API base URL must be a string.")
    raw = base_url.strip()
    if not raw:
        return DEFAULT_BASE_URL
    if _CONTROL_OR_SPACE_RE.search(raw):
        raise ValueError("Lusor API base URL must not contain whitespace or control characters.")
    if "?" in raw or "#" in raw:
        raise ValueError("Lusor API base URL must not contain query strings or fragments.")
    if "@" in raw:
        raise ValueError("Lusor API base URL must not include embedded credentials or '@' delimiters.")

    parsed = urlsplit(raw)
    scheme = parsed.scheme.lower()
    if scheme not in ("https", "http"):
        raise ValueError("Lusor API base URL must use https://, or http:// strictly on loopback.")
    if not parsed.hostname:
        raise ValueError("Lusor API base URL must include a hostname.")
    if parsed.username is not None or parsed.password is not None or "@" in parsed.netloc:
        raise ValueError("Lusor API base URL must not include embedded credentials.")
    if parsed.query or parsed.fragment:
        raise ValueError("Lusor API base URL must not contain query strings or fragments.")
    if scheme == "http" and parsed.hostname.lower() not in _LOOPBACK_HOSTS:
        raise ValueError(
            "Plain HTTP is only allowed strictly on loopback hosts (localhost, 127.0.0.1, ::1, [::1])."
        )
    return raw.rstrip("/")


def validate_api_key(api_key: Any) -> str:
    """Validate a Lusor API key without echoing its value."""
    if not isinstance(api_key, str):
        raise ValueError("Lusor API key is required. Set api_key or LUSOR_API_KEY.")
    trimmed = api_key.strip()
    if not trimmed or _CONTROL_OR_SPACE_RE.search(trimmed):
        raise ValueError("Lusor API key must be a non-empty token with no whitespace or control characters.")
    return trimmed


def resolve_api_key(api_key: str | None) -> str:
    value = api_key if api_key is not None and str(api_key).strip() != "" else os.environ.get("LUSOR_API_KEY")
    return validate_api_key(value)


def resolve_base_url(base_url: str | None) -> str:
    value = base_url if base_url is not None and str(base_url).strip() != "" else os.environ.get("LUSOR_API_BASE_URL")
    return validate_base_url(value)


def validate_task_id(task_id: Any) -> str:
    """Validate a task ID path segment before interpolating into a request path."""
    if not isinstance(task_id, str):
        raise ValueError("task_id must be a non-empty string.")
    trimmed = task_id.strip()
    if not trimmed or trimmed in (".", "..") or not _TASK_ID_RE.match(trimmed):
        raise ValueError("task_id contains invalid characters.")
    return trimmed


def validate_positive_seconds(name: str, value: Any, *, maximum: float | None = None) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a positive number of seconds.")
    seconds = float(value)
    if not math.isfinite(seconds) or seconds <= 0:
        raise ValueError(f"{name} must be a positive number of seconds.")
    if maximum is not None and seconds > maximum:
        return maximum
    return seconds


def redact_secret(text: str, secret: str) -> str:
    output = text
    trimmed = secret.strip()
    if trimmed:
        output = output.replace(trimmed, "[REDACTED]")
    if secret and secret != trimmed:
        output = output.replace(secret, "[REDACTED]")
    output = _HEADER_SECRET_RE.sub(r"\1[REDACTED]", output)
    output = _BEARER_SECRET_RE.sub(r"\1[REDACTED]", output)
    return output


def _validate_non_negative_int(field_name: str, value: Any) -> None:
    if not _is_int(value) or value < 0:
        raise ValueError(f"{field_name} must be a non-negative 0-based integer.")


def _validate_single_direct_action(action: Any) -> dict[str, Any]:
    if not isinstance(action, dict):
        raise ValueError("Each direct action must be a dict.")
    action_type = action.get("type")
    if not isinstance(action_type, str) or action_type not in _ALLOWED_DIRECT_TYPES:
        raise ValueError(f"Unsupported direct action type {action_type!r}.")

    if action_type == "tap":
        has_ref = isinstance(action.get("ref"), str) and bool(action["ref"].strip())
        has_selector = any(
            isinstance(action.get(key), str) and bool(action[key].strip())
            for key in ("text", "desc", "res")
        )
        has_coords = _is_finite_non_negative_number(action.get("x")) and _is_finite_non_negative_number(
            action.get("y")
        )
        if "index" in action:
            if not has_selector:
                raise ValueError(
                    "Legacy 1-based bare index tap targeting is unsupported. "
                    "Use generational ref ('e0'), 0-based declarative selector ({text|desc|res, index}), or {x, y}."
                )
            _validate_non_negative_int("index", action["index"])
        if "ref" in action:
            if not isinstance(action["ref"], str) or not _REF_RE.match(action["ref"].strip()):
                raise ValueError("Tap ref must match generational snapshot ref format such as 'e0' or 's1:e0'.")
        if "seq" in action:
            _validate_non_negative_int("seq", action["seq"])
        if not has_ref and not has_selector and not has_coords:
            raise ValueError(
                "Tap action requires a snapshot ref ('e0'), a selector (text, desc, or res), or coordinates (x, y)."
            )

    elif action_type == "fill":
        if "index" in action:
            if "selector" in action and action["selector"] is not None:
                raise ValueError(
                    "Top-level fill.index is unsupported when selector is present; "
                    "put 0-based index inside selector ({text|desc|res, index})."
                )
            raise ValueError(
                "Legacy 1-based bare index fill targeting is unsupported. "
                "Use generational ref ('e0') or selector ({text|desc|res, index})."
            )
        has_ref = "ref" in action
        has_selector = "selector" in action and action["selector"] is not None
        if has_ref:
            if not isinstance(action["ref"], str) or not _REF_RE.match(action["ref"].strip()):
                raise ValueError("Fill ref must match generational snapshot ref format such as 'e0' or 's1:e0'.")
        if "seq" in action:
            _validate_non_negative_int("seq", action["seq"])
        if has_selector:
            selector = action["selector"]
            if not isinstance(selector, dict):
                raise ValueError("Fill selector must be a dict.")
            matched_keys = [
                key for key in ("text", "desc", "res")
                if isinstance(selector.get(key), str) and bool(selector[key].strip())
            ]
            if len(matched_keys) != 1:
                raise ValueError("Fill selector requires exactly one of 'text', 'desc', or 'res'.")
            if "index" in selector:
                _validate_non_negative_int("selector.index", selector["index"])
        if not has_ref and not has_selector:
            raise ValueError("Fill action requires a snapshot ref ('e0') or a declarative selector.")
        if not isinstance(action.get("text"), str) or not action["text"]:
            raise ValueError("Fill action requires non-empty text.")

    return action


def validate_direct_actions(direct: Any) -> dict[str, Any] | list[dict[str, Any]]:
    """Validate direct interact action(s) against 0-based InteractEngine targeting rules."""
    if isinstance(direct, dict):
        return _validate_single_direct_action(direct)
    if isinstance(direct, list):
        if not 1 <= len(direct) <= 100:
            raise ValueError("direct action list must contain between 1 and 100 actions.")
        return [_validate_single_direct_action(item) for item in direct]
    raise ValueError("direct must be an action dict or a list of 1 to 100 action dicts.")


class LusorRestClient:
    """HTTP client for the Lusor /v1 REST API with X-Api-Key auth and disabled redirects."""

    def __init__(
        self,
        api_key: str | None = None,
        *,
        base_url: str | None = None,
        request_timeout: float = 30.0,
        transport: httpx.BaseTransport | None = None,
        sleep_fn: Callable[[float], None] = time.sleep,
        monotonic_fn: Callable[[], float] = time.monotonic,
    ) -> None:
        self._api_key = resolve_api_key(api_key)
        self.base_url = resolve_base_url(base_url)
        self._request_timeout = validate_positive_seconds("request_timeout", request_timeout)
        self._sleep = sleep_fn
        self._monotonic = monotonic_fn
        # INVARIANT: Redirects stay disabled so X-Api-Key is never forwarded across origins.
        self._http = httpx.Client(
            base_url=self.base_url,
            follow_redirects=False,
            timeout=self._request_timeout,
            transport=transport,
            headers={
                "X-Api-Key": self._api_key,
                "Accept": "application/json",
                "User-Agent": "lusor-langflow/0.1.0",
            },
        )

    def __repr__(self) -> str:
        return f"LusorRestClient(base_url={self.base_url!r})"

    def __str__(self) -> str:
        return self.__repr__()

    def __getstate__(self) -> dict[str, Any]:
        raise TypeError("LusorRestClient cannot be pickled.")

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> LusorRestClient:
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def _redact(self, text: str) -> str:
        return redact_secret(text, self._api_key)

    def request_json(
        self,
        method: str,
        path: str,
        *,
        body: dict[str, Any] | None = None,
        params: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        if not path.startswith("/v1/"):
            raise ValueError("API path must start with /v1/.")
        filtered_params = (
            {k: v for k, v in params.items() if v is not None and str(v) != ""}
            if params
            else None
        )
        try:
            response = self._http.request(method, path, json=body, params=filtered_params)
        except httpx.HTTPError as exc:
            raise LusorClientError(f"Lusor API request failed: {self._redact(str(exc))}") from None

        if 300 <= response.status_code < 400:
            raise LusorClientError(
                f"Lusor API returned redirect HTTP {response.status_code}; redirects are blocked to protect API keys.",
                status_code=response.status_code,
                error_code="redirect_blocked",
            )

        payload: Any = None
        if response.content:
            try:
                payload = response.json()
            except ValueError:
                payload = None

        if response.status_code >= 400:
            error_code: str | None = None
            detail = f"HTTP {response.status_code}"
            if isinstance(payload, dict):
                raw_err = payload.get("error")
                raw_msg = payload.get("message")
                if isinstance(raw_err, str) and raw_err:
                    error_code = self._redact(raw_err)
                if isinstance(raw_msg, str) and raw_msg:
                    detail = raw_msg
                elif error_code:
                    detail = error_code
            elif response.text:
                detail = response.text[:300]
            raise LusorClientError(
                f"Lusor API error ({response.status_code}): {self._redact(detail)}",
                status_code=response.status_code,
                error_code=error_code,
            )

        if not isinstance(payload, dict):
            raise LusorClientError(
                f"Lusor API returned an unexpected non-object response for {method} {path}.",
                status_code=response.status_code,
            )
        return payload

    def verify_credentials(self) -> dict[str, Any]:
        return self.request_json("GET", "/v1/me")

    def list_phones(self, workspace_id: str | None = None) -> dict[str, Any]:
        return self.request_json("GET", "/v1/devices", params={"workspaceId": workspace_id})

    def poll_task(
        self,
        status_path: str,
        task_id: str,
        terminal_statuses: frozenset[str],
        *,
        poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        workspace_id: str | None = None,
    ) -> dict[str, Any]:
        safe_id = validate_task_id(task_id)
        interval = validate_positive_seconds("poll_interval_seconds", poll_interval_seconds)
        timeout = validate_positive_seconds("timeout_seconds", timeout_seconds, maximum=MAX_TIMEOUT_SECONDS)
        deadline = self._monotonic() + timeout
        last_status = "processing"

        while True:
            result = self.request_json(
                "GET",
                f"{status_path}/{safe_id}",
                params={"workspaceId": workspace_id},
            )
            status = result.get("status")
            if isinstance(status, str) and status:
                last_status = status
            if status in terminal_statuses:
                result.setdefault("id", safe_id)
                return result
            remaining = deadline - self._monotonic()
            if remaining <= 0:
                raise LusorTimeoutError(
                    f"Lusor task {safe_id} did not finish within {timeout:g}s (last status: {last_status}). "
                    "Check status by task_id instead of starting a duplicate.",
                    error_code="timeout",
                    task_id=safe_id,
                )
            self._sleep(min(interval, remaining))

    def _start_and_maybe_poll(
        self,
        path: str,
        payload: dict[str, Any],
        terminal_statuses: frozenset[str],
        *,
        status_path: str | None = None,
        wait: bool = True,
        poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        workspace_id: str | None = None,
    ) -> dict[str, Any]:
        started = self.request_json("POST", path, body=payload)
        task_id = started.get("id")
        if not isinstance(task_id, str) or not task_id or not wait:
            return started
        result = self.poll_task(
            status_path or path,
            task_id,
            terminal_statuses,
            poll_interval_seconds=poll_interval_seconds,
            timeout_seconds=timeout_seconds,
            workspace_id=workspace_id,
        )
        if "liveViewUrl" in started and "liveViewUrl" not in result:
            result["liveViewUrl"] = started["liveViewUrl"]
        return result

    def scrape(
        self,
        payload: dict[str, Any],
        *,
        wait: bool = True,
        poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        workspace_id: str | None = None,
    ) -> dict[str, Any]:
        return self._start_and_maybe_poll(
            "/v1/scrape",
            payload,
            STANDARD_TERMINAL_STATUSES,
            wait=wait,
            poll_interval_seconds=poll_interval_seconds,
            timeout_seconds=timeout_seconds,
            workspace_id=workspace_id,
        )

    def search(
        self,
        payload: dict[str, Any],
        *,
        wait: bool = True,
        poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        workspace_id: str | None = None,
    ) -> dict[str, Any]:
        return self._start_and_maybe_poll(
            "/v1/search",
            payload,
            STANDARD_TERMINAL_STATUSES,
            wait=wait,
            poll_interval_seconds=poll_interval_seconds,
            timeout_seconds=timeout_seconds,
            workspace_id=workspace_id,
        )

    def crawl(
        self,
        payload: dict[str, Any],
        *,
        wait: bool = True,
        poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        workspace_id: str | None = None,
    ) -> dict[str, Any]:
        return self._start_and_maybe_poll(
            "/v1/crawl",
            payload,
            STANDARD_TERMINAL_STATUSES,
            wait=wait,
            poll_interval_seconds=poll_interval_seconds,
            timeout_seconds=timeout_seconds,
            workspace_id=workspace_id,
        )

    def map(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self.request_json("POST", "/v1/map", body=payload)

    def interact_start(
        self,
        payload: dict[str, Any],
        *,
        wait: bool = True,
        poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        workspace_id: str | None = None,
    ) -> dict[str, Any]:
        if "direct" in payload:
            payload = {**payload, "direct": validate_direct_actions(payload["direct"])}
        has_turn = any(key in payload for key in ("prompt", "code", "direct"))
        status_path = "/v1/interact" if has_turn else "/v1/scrape"
        return self._start_and_maybe_poll(
            "/v1/interact",
            payload,
            AGENT_TERMINAL_STATUSES,
            status_path=status_path,
            wait=wait,
            poll_interval_seconds=poll_interval_seconds,
            timeout_seconds=timeout_seconds,
            workspace_id=workspace_id,
        )

    def interact_continue(
        self,
        task_id: str,
        payload: dict[str, Any],
        *,
        wait: bool = True,
        poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        workspace_id: str | None = None,
    ) -> dict[str, Any]:
        safe_id = validate_task_id(task_id)
        if "direct" in payload:
            payload = {**payload, "direct": validate_direct_actions(payload["direct"])}
        started = self.request_json("POST", f"/v1/interact/{safe_id}", body=payload)
        if not wait:
            return started
        return self.poll_task(
            "/v1/interact",
            safe_id,
            AGENT_TERMINAL_STATUSES,
            poll_interval_seconds=poll_interval_seconds,
            timeout_seconds=timeout_seconds,
            workspace_id=workspace_id,
        )

    def interact_status(self, task_id: str, workspace_id: str | None = None) -> dict[str, Any]:
        safe_id = validate_task_id(task_id)
        result = self.request_json(
            "GET",
            f"/v1/interact/{safe_id}",
            params={"workspaceId": workspace_id},
        )
        result.setdefault("id", safe_id)
        return result

    def interact_stop(self, task_id: str) -> dict[str, Any]:
        safe_id = validate_task_id(task_id)
        return self.request_json("POST", f"/v1/interact/{safe_id}/stop")

    def agent(
        self,
        payload: dict[str, Any],
        *,
        wait: bool = True,
        poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        workspace_id: str | None = None,
    ) -> dict[str, Any]:
        return self._start_and_maybe_poll(
            "/v1/agent",
            payload,
            AGENT_TERMINAL_STATUSES,
            wait=wait,
            poll_interval_seconds=poll_interval_seconds,
            timeout_seconds=timeout_seconds,
            workspace_id=workspace_id,
        )

    def agent_status(self, task_id: str, workspace_id: str | None = None) -> dict[str, Any]:
        safe_id = validate_task_id(task_id)
        result = self.request_json(
            "GET",
            f"/v1/agent/{safe_id}",
            params={"workspaceId": workspace_id},
        )
        result.setdefault("id", safe_id)
        return result

    def stop_session(self, task_id: str, workspace_id: str | None = None) -> dict[str, Any]:
        safe_id = validate_task_id(task_id)
        body = {"workspaceId": workspace_id} if workspace_id else None
        return self.request_json("POST", f"/v1/sessions/{safe_id}/stop", body=body)
