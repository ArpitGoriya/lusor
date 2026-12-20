from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.payg_device_delete_response_status import PaygDeviceDeleteResponseStatus

T = TypeVar("T", bound="PaygDeviceDeleteResponse")


@_attrs_define
class PaygDeviceDeleteResponse:
    """
    Attributes:
        device_id (str):
        status (PaygDeviceDeleteResponseStatus):
    """

    device_id: str
    status: PaygDeviceDeleteResponseStatus
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        device_id = self.device_id

        status = self.status.value

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "deviceId": device_id,
                "status": status,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        device_id = d.pop("deviceId")

        status = PaygDeviceDeleteResponseStatus(d.pop("status"))

        payg_device_delete_response = cls(
            device_id=device_id,
            status=status,
        )

        payg_device_delete_response.additional_properties = d
        return payg_device_delete_response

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
