from __future__ import annotations

from typing import Any

from dify_plugin import ToolProvider
from dify_plugin.errors.tool import ToolProviderCredentialValidationError

from tools.lusor_client import LusorClientError, LusorRestClient


class LusorProvider(ToolProvider):
    def _validate_credentials(self, credentials: dict[str, Any]) -> None:
        api_key = credentials.get("api_key")
        base_url = credentials.get("api_base_url") or None
        try:
            with LusorRestClient(api_key=api_key, base_url=base_url, request_timeout=15.0) as client:
                client.validate_credentials()
        except (ValueError, LusorClientError) as exc:
            raise ToolProviderCredentialValidationError(str(exc)) from None
