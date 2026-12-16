from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="DeviceStaticIpEnableInput")


@_attrs_define
class DeviceStaticIpEnableInput:
    """
    Attributes:
        proxy_id (int | Unset): A Persistent IP the workspace owns (`proxyId` in `GET …/static-ip/owned`).
    """

    proxy_id: int | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        proxy_id = self.proxy_id

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update({})
        if proxy_id is not UNSET:
            field_dict["proxyId"] = proxy_id

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        proxy_id = d.pop("proxyId", UNSET)

        device_static_ip_enable_input = cls(
            proxy_id=proxy_id,
        )

        device_static_ip_enable_input.additional_properties = d
        return device_static_ip_enable_input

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
