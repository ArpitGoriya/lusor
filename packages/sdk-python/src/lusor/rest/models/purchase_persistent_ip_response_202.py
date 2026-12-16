from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.persistent_ip_purchase_started import PersistentIpPurchaseStarted


T = TypeVar("T", bound="PurchasePersistentIpResponse202")


@_attrs_define
class PurchasePersistentIpResponse202:
    """
    Attributes:
        data (PersistentIpPurchaseStarted):
    """

    data: PersistentIpPurchaseStarted
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        data = self.data.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "data": data,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.persistent_ip_purchase_started import PersistentIpPurchaseStarted  # noqa: PLC0415

        d = dict(src_dict)
        data = PersistentIpPurchaseStarted.from_dict(d.pop("data"))

        purchase_persistent_ip_response_202 = cls(
            data=data,
        )

        purchase_persistent_ip_response_202.additional_properties = d
        return purchase_persistent_ip_response_202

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
