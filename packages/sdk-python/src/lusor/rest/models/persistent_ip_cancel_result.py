from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="PersistentIpCancelResult")


@_attrs_define
class PersistentIpCancelResult:
    """
    Attributes:
        proxy_id (str):
        cancel_at (str): When the IP stops working (ISO 8601).
        quantity_change (int):
    """

    proxy_id: str
    cancel_at: str
    quantity_change: int
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        proxy_id = self.proxy_id

        cancel_at = self.cancel_at

        quantity_change = self.quantity_change

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "proxyId": proxy_id,
                "cancelAt": cancel_at,
                "quantityChange": quantity_change,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        proxy_id = d.pop("proxyId")

        cancel_at = d.pop("cancelAt")

        quantity_change = d.pop("quantityChange")

        persistent_ip_cancel_result = cls(
            proxy_id=proxy_id,
            cancel_at=cancel_at,
            quantity_change=quantity_change,
        )

        persistent_ip_cancel_result.additional_properties = d
        return persistent_ip_cancel_result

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
