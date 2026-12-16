from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_reset_accepted_state import DeviceResetAcceptedState

T = TypeVar("T", bound="DeviceResetAccepted")


@_attrs_define
class DeviceResetAccepted:
    """
    Attributes:
        device_id (str):
        attempt (int): This wipe's attempt number; `GET …/reset` reports it.
        state (DeviceResetAcceptedState):
    """

    device_id: str
    attempt: int
    state: DeviceResetAcceptedState
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        device_id = self.device_id

        attempt = self.attempt

        state = self.state.value

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "device_id": device_id,
                "attempt": attempt,
                "state": state,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        device_id = d.pop("device_id")

        attempt = d.pop("attempt")

        state = DeviceResetAcceptedState(d.pop("state"))

        device_reset_accepted = cls(
            device_id=device_id,
            attempt=attempt,
            state=state,
        )

        device_reset_accepted.additional_properties = d
        return device_reset_accepted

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
