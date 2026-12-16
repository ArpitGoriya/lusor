from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.device_static_ip_replacement_quote_price import DeviceStaticIpReplacementQuotePrice
    from ..models.device_static_ip_replacement_quote_replacements_item import (
        DeviceStaticIpReplacementQuoteReplacementsItem,
    )
    from ..models.device_static_ip_replacement_quote_shared_with_item import (
        DeviceStaticIpReplacementQuoteSharedWithItem,
    )


T = TypeVar("T", bound="DeviceStaticIpReplacementQuote")


@_attrs_define
class DeviceStaticIpReplacementQuote:
    """
    Attributes:
        price (DeviceStaticIpReplacementQuotePrice):
        used (int): Replacements in the last 24 hours.
        limit (int):
        remaining (int):
        replacements (list[DeviceStaticIpReplacementQuoteReplacementsItem]):
        shared_with (list[DeviceStaticIpReplacementQuoteSharedWithItem]): The other phones on this IP; a replacement
            moves them too.
    """

    price: DeviceStaticIpReplacementQuotePrice
    used: int
    limit: int
    remaining: int
    replacements: list[DeviceStaticIpReplacementQuoteReplacementsItem]
    shared_with: list[DeviceStaticIpReplacementQuoteSharedWithItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        price = self.price.to_dict()

        used = self.used

        limit = self.limit

        remaining = self.remaining

        replacements = []
        for replacements_item_data in self.replacements:
            replacements_item = replacements_item_data.to_dict()
            replacements.append(replacements_item)

        shared_with = []
        for shared_with_item_data in self.shared_with:
            shared_with_item = shared_with_item_data.to_dict()
            shared_with.append(shared_with_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "price": price,
                "used": used,
                "limit": limit,
                "remaining": remaining,
                "replacements": replacements,
                "sharedWith": shared_with,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_static_ip_replacement_quote_price import DeviceStaticIpReplacementQuotePrice  # noqa: PLC0415
        from ..models.device_static_ip_replacement_quote_replacements_item import (
            DeviceStaticIpReplacementQuoteReplacementsItem,  # noqa: PLC0415
        )
        from ..models.device_static_ip_replacement_quote_shared_with_item import (
            DeviceStaticIpReplacementQuoteSharedWithItem,  # noqa: PLC0415
        )

        d = dict(src_dict)
        price = DeviceStaticIpReplacementQuotePrice.from_dict(d.pop("price"))

        used = d.pop("used")

        limit = d.pop("limit")

        remaining = d.pop("remaining")

        replacements = []
        _replacements = d.pop("replacements")
        for replacements_item_data in _replacements:
            replacements_item = DeviceStaticIpReplacementQuoteReplacementsItem.from_dict(replacements_item_data)

            replacements.append(replacements_item)

        shared_with = []
        _shared_with = d.pop("sharedWith")
        for shared_with_item_data in _shared_with:
            shared_with_item = DeviceStaticIpReplacementQuoteSharedWithItem.from_dict(shared_with_item_data)

            shared_with.append(shared_with_item)

        device_static_ip_replacement_quote = cls(
            price=price,
            used=used,
            limit=limit,
            remaining=remaining,
            replacements=replacements,
            shared_with=shared_with,
        )

        device_static_ip_replacement_quote.additional_properties = d
        return device_static_ip_replacement_quote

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
