from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.payg_device_create_response_status import PaygDeviceCreateResponseStatus

T = TypeVar("T", bound="PaygDeviceCreateResponse")


@_attrs_define
class PaygDeviceCreateResponse:
    """
    Attributes:
        device_id (str):
        status (PaygDeviceCreateResponseStatus):
        created (bool): True when a new phone was created; false when replayed via `Idempotency-Key`.
    """

    device_id: str
    status: PaygDeviceCreateResponseStatus
    created: bool
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        device_id = self.device_id

        status = self.status.value

        created = self.created

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "deviceId": device_id,
                "status": status,
                "created": created,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        device_id = d.pop("deviceId")

        status = PaygDeviceCreateResponseStatus(d.pop("status"))

        created = d.pop("created")

        payg_device_create_response = cls(
            device_id=device_id,
            status=status,
            created=created,
        )

        payg_device_create_response.additional_properties = d
        return payg_device_create_response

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
