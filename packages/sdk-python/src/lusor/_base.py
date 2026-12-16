from __future__ import annotations

import math
import time
from collections.abc import Callable, Mapping
from typing import TYPE_CHECKING, Any, Protocol, Self, TypeVar, cast, overload
from uuid import UUID

from ._errors import LusorApiError, LusorError, LusorTimeoutError
from .rest.api.devices import get_device_restart
from .rest.models import DeviceRestart

RESTART_BACK = frozenset({"back", "needs_unlock"})
RESTART_UNDER_WAY = frozenset({"accepted", "offline"})

if TYPE_CHECKING:
    from ._client import Lusor
    from ._surface import Device, Session
    from .rest import AuthenticatedClient
    from .rest.models import ErrorResponse, GetDeviceRestartResponse200
    from .rest.types import Response, Unset


class _Body(Protocol):
    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self: ...


_T = TypeVar("_T", bound=_Body)


@overload
def _model(cls: type[_T], value: _T | dict[str, Any]) -> _T: ...


@overload
def _model(cls: type[_T], value: _T | dict[str, Any] | Unset) -> _T | Unset: ...


def _model(cls: type[_T], value: _T | dict[str, Any] | Unset) -> _T | Unset:
    """A request body given as a dict with the API's own field names, read into its model."""
    return cls.from_dict(value) if isinstance(value, dict) else value


class _Group:
    def __init__(
        self, lusor: Lusor, device: Device | None = None, session: Session | None = None
    ) -> None:
        self._lusor = lusor
        self._device = device
        self._session = session


class _DeviceBase:
    def __init__(
        self, lusor: Lusor, id: str, *, workspace_id: UUID | str | None, info: object
    ) -> None:
        self._lusor = lusor
        self._device = cast("Device", self)
        self.id = id
        self.info = info
        """The phone's row from the list that returned this handle; None from `lusor.device(id)`."""
        self._workspace_id = None if workspace_id is None else UUID(str(workspace_id))

    def _workspace(
        self,
        deadline: float | None = None,
        timed_out: Callable[[], LusorTimeoutError] = LusorTimeoutError,
    ) -> UUID:
        if self._workspace_id is None:
            self._workspace_id = self._lusor._key_workspace(deadline, timed_out)
        return self._workspace_id

    def __repr__(self) -> str:
        return f"Device({self.id!r})"

    def restart(
        self, *, poll_interval: float = 5, timeout: float = 300
    ) -> DeviceRestart:
        """Restart the phone once and wait for it to come back. Nothing on the phone is erased.

        Returns the restart's progress once the phone reconnected: `state` `back`, or `needs_unlock` when it came back
        locked. Reads the progress every `poll_interval` seconds for up to `timeout` seconds.

        Raises `LusorApiError` when the phone can't be restarted (409 `not_supported`, `full_access_required`,
        `device_offline` or `phone_busy`; 402 `billing_required`), and nothing was restarted. Raises `LusorError` when
        the restart failed, and `LusorTimeoutError` when the phone was not back in time; the restart goes on, and
        `get_restart()` reads it.
        """
        for name, seconds in (("poll_interval", poll_interval), ("timeout", timeout)):
            if not math.isfinite(seconds) or seconds <= 0:
                raise LusorError(f"{name} must be a positive number of seconds.")
        device, lusor = self._device, self._lusor
        workspace = device._workspace()
        deadline = time.monotonic() + timeout

        def read_progress(
            rest: AuthenticatedClient,
        ) -> Response[ErrorResponse | GetDeviceRestartResponse200]:
            return get_device_restart.sync_detailed(workspace, device.id, client=rest)

        try:
            restart_id = device.start_restart().data.restart_id
        except LusorApiError as error:
            if error.status_code != 503 or error.error != "restart_outcome_unknown":
                raise
            lost_answer_timed_out = LusorTimeoutError(
                f"{device.id}'s restart answer was lost and its progress was not read within {timeout:g}s. "
                "Read it with get_restart() before restarting again."
            )
            try:
                latest = lusor._read(
                    read_progress, deadline, lambda: lost_answer_timed_out, attempts=1
                ).data
            except LusorError as read_error:
                if read_error is lost_answer_timed_out:
                    raise
                raise error from None
            if latest.restart_id is None or latest.state not in RESTART_UNDER_WAY:
                raise
            restart_id = latest.restart_id

        last: DeviceRestart | None = None

        def timed_out() -> LusorTimeoutError:
            return LusorTimeoutError(
                f"{device.id} was not back from restart {restart_id} within {timeout:g}s"
                + ("" if last is None else f" (last state: {last.state})")
                + ". The restart goes on; read it with get_restart()."
            )

        while True:
            progress = lusor._read(read_progress, deadline, timed_out).data
            if progress.restart_id == restart_id:
                last = progress
                if progress.state == "failed":
                    raise LusorError(
                        f"{device.id}'s restart {restart_id} failed: {progress.reason or 'restart_failed'}"
                    )
                if progress.state in RESTART_BACK:
                    return progress
            if time.monotonic() + poll_interval > deadline:
                raise timed_out()
            time.sleep(poll_interval)


class _SessionBase:
    def __init__(self, lusor: Lusor, id: str, *, info: object) -> None:
        self._lusor = lusor
        self._session = self
        self.id = id
        self.info = info
        """The run's row from the list that returned this handle; None from `lusor.session(id)`."""

    def __repr__(self) -> str:
        return f"Session({self.id!r})"
