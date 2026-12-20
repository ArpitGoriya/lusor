from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.payg_device_resume_response_status import PaygDeviceResumeResponseStatus

T = TypeVar("T", bound="PaygDeviceResumeResponse")


@_attrs_define
class PaygDeviceResumeResponse:
    """
    Attributes:
        device_id (str):
        status (PaygDeviceResumeResponseStatus):
        already_awake (bool):
        proxy_reapplied (bool):
    """

    device_id: str
    status: PaygDeviceResumeResponseStatus
    already_awake: bool
    proxy_reapplied: bool
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        device_id = self.device_id

        status = self.status.value

        already_awake = self.already_awake

        proxy_reapplied = self.proxy_reapplied

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "deviceId": device_id,
                "status": status,
                "alreadyAwake": already_awake,
                "proxyReapplied": proxy_reapplied,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        device_id = d.pop("deviceId")

        status = PaygDeviceResumeResponseStatus(d.pop("status"))

        already_awake = d.pop("alreadyAwake")

        proxy_reapplied = d.pop("proxyReapplied")

        payg_device_resume_response = cls(
            device_id=device_id,
            status=status,
            already_awake=already_awake,
            proxy_reapplied=proxy_reapplied,
        )

        payg_device_resume_response.additional_properties = d
        return payg_device_resume_response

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
