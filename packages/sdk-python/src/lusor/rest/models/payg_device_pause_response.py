from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.payg_device_pause_response_status import PaygDevicePauseResponseStatus

T = TypeVar("T", bound="PaygDevicePauseResponse")


@_attrs_define
class PaygDevicePauseResponse:
    """
    Attributes:
        device_id (str):
        status (PaygDevicePauseResponseStatus):
        already_paused (bool):
    """

    device_id: str
    status: PaygDevicePauseResponseStatus
    already_paused: bool
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        device_id = self.device_id

        status = self.status.value

        already_paused = self.already_paused

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "deviceId": device_id,
                "status": status,
                "alreadyPaused": already_paused,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        device_id = d.pop("deviceId")

        status = PaygDevicePauseResponseStatus(d.pop("status"))

        already_paused = d.pop("alreadyPaused")

        payg_device_pause_response = cls(
            device_id=device_id,
            status=status,
            already_paused=already_paused,
        )

        payg_device_pause_response.additional_properties = d
        return payg_device_pause_response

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
