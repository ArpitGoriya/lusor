from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_internet_location_change_warning_code import DeviceInternetLocationChangeWarningCode

T = TypeVar("T", bound="DeviceInternetLocationChangeWarning")


@_attrs_define
class DeviceInternetLocationChangeWarning:
    """Present when a change of an active Lusor Internet route that pins a city and an `asn` got no exit within 60 seconds,
    by exit reads that succeeded. The location is saved.

        Attributes:
            code (DeviceInternetLocationChangeWarningCode):
            message (str): A sentence to show the user, for example `No homes for this provider in Pasco right now. Try
                without a provider.`
    """

    code: DeviceInternetLocationChangeWarningCode
    message: str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        code = self.code.value

        message = self.message

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "code": code,
                "message": message,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        code = DeviceInternetLocationChangeWarningCode(d.pop("code"))

        message = d.pop("message")

        device_internet_location_change_warning = cls(
            code=code,
            message=message,
        )

        device_internet_location_change_warning.additional_properties = d
        return device_internet_location_change_warning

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
