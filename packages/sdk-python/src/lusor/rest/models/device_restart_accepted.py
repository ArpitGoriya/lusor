from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_restart_accepted_state import DeviceRestartAcceptedState

T = TypeVar("T", bound="DeviceRestartAccepted")


@_attrs_define
class DeviceRestartAccepted:
    """
    Attributes:
        device_id (str):
        restart_id (str): This restart's id; `GET …/restart` reports it.
        state (DeviceRestartAcceptedState):
        started_at (datetime.datetime):
    """

    device_id: str
    restart_id: str
    state: DeviceRestartAcceptedState
    started_at: datetime.datetime
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        device_id = self.device_id

        restart_id = self.restart_id

        state = self.state.value

        started_at = self.started_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "deviceId": device_id,
                "restartId": restart_id,
                "state": state,
                "startedAt": started_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        device_id = d.pop("deviceId")

        restart_id = d.pop("restartId")

        state = DeviceRestartAcceptedState(d.pop("state"))

        started_at = datetime.datetime.fromisoformat(d.pop("startedAt"))

        device_restart_accepted = cls(
            device_id=device_id,
            restart_id=restart_id,
            state=state,
            started_at=started_at,
        )

        device_restart_accepted.additional_properties = d
        return device_restart_accepted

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
