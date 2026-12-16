from collections.abc import Mapping
from typing import Any


class LusorError(Exception):
    """Any failure the SDK reports: a refused request, a task that ended without a result, a transport error."""


class LusorTimeoutError(LusorError):
    """A request, or a wait for a task, ran out of time. A task keeps running on the phone after its wait stops."""


class LusorApiError(LusorError):
    """The API answered with an error status.

    `error` is the API's error code (`device_busy`, `credits_exhausted`, …) and `body` the decoded JSON answer, with
    every field the API sent (`devices` on a device refusal, for example), or the answer's text when it is not JSON (an
    error page from the network in front of the API). `headers` carries `Retry-After`.
    """

    def __init__(
        self,
        status_code: int,
        error: str | None,
        message: str,
        body: Any,
        headers: Mapping[str, str],
    ) -> None:
        super().__init__(
            f"{status_code} {error}: {message}"
            if error
            else f"{status_code}: {message}"
        )
        self.status_code = status_code
        self.error = error
        self.message = message
        self.body = body
        self.headers = headers
