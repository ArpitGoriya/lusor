from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_restart_reason_type_1 import DeviceRestartReasonType1
from ..models.device_restart_state import DeviceRestartState

T = TypeVar("T", bound="DeviceRestart")


@_attrs_define
class DeviceRestart:
    """
    Attributes:
        device_id (str):
        state (DeviceRestartState):
        restart_id (None | str): The restart this progress belongs to; null when none has run.
        started_at (datetime.datetime | None):
        reconnected_at (datetime.datetime | None): When the phone reconnected after this restart.
        reason (DeviceRestartReasonType1 | None): Why the restart failed; null unless `state` is `failed`.
    """

    device_id: str
    state: DeviceRestartState
    restart_id: None | str
    started_at: datetime.datetime | None
    reconnected_at: datetime.datetime | None
    reason: DeviceRestartReasonType1 | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        device_id = self.device_id

        state = self.state.value

        restart_id: None | str
        restart_id = self.restart_id

        started_at: None | str
        if isinstance(self.started_at, datetime.datetime):
            started_at = self.started_at.isoformat()
        else:
            started_at = self.started_at

        reconnected_at: None | str
        if isinstance(self.reconnected_at, datetime.datetime):
            reconnected_at = self.reconnected_at.isoformat()
        else:
            reconnected_at = self.reconnected_at

        reason: None | str
        if isinstance(self.reason, DeviceRestartReasonType1):
            reason = self.reason.value
        else:
            reason = self.reason

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "deviceId": device_id,
                "state": state,
                "restartId": restart_id,
                "startedAt": started_at,
                "reconnectedAt": reconnected_at,
                "reason": reason,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        device_id = d.pop("deviceId")

        state = DeviceRestartState(d.pop("state"))

        def _parse_restart_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        restart_id = _parse_restart_id(d.pop("restartId"))

        def _parse_started_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                started_at_type_0 = datetime.datetime.fromisoformat(data)

                return started_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        started_at = _parse_started_at(d.pop("startedAt"))

        def _parse_reconnected_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                reconnected_at_type_0 = datetime.datetime.fromisoformat(data)

                return reconnected_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        reconnected_at = _parse_reconnected_at(d.pop("reconnectedAt"))

        def _parse_reason(data: object) -> DeviceRestartReasonType1 | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                reason_type_1 = DeviceRestartReasonType1(data)

                return reason_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(DeviceRestartReasonType1 | None, data)

        reason = _parse_reason(d.pop("reason"))

        device_restart = cls(
            device_id=device_id,
            state=state,
            restart_id=restart_id,
            started_at=started_at,
            reconnected_at=reconnected_at,
            reason=reason,
        )

        device_restart.additional_properties = d
        return device_restart

    @property
    def additional_keys(self) -> list[str]:
        return list(self.additional_properties.keys())

    def __getitem__(self, key: str) -> Any:
        return self.additional_properties[key]

    def __setitem__(self, key: str, value: Any) -> None:
        self.additional_properties[key] = value

    def __delitem__(self, key: str) -> None:
        del self.additional_properties[key]

    def __contains__(self, key: str) -> bool:
        return key in self.additional_properties
