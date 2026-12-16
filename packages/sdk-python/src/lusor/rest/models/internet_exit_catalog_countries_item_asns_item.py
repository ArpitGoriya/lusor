from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="InternetExitCatalogCountriesItemAsnsItem")


@_attrs_define
class InternetExitCatalogCountriesItemAsnsItem:
    """
    Attributes:
        asn (int):
        name (str):
        mobile (bool): True for a mobile carrier.
    """

    asn: int
    name: str
    mobile: bool
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        asn = self.asn

        name = self.name

        mobile = self.mobile

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "asn": asn,
                "name": name,
                "mobile": mobile,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        asn = d.pop("asn")

        name = d.pop("name")

        mobile = d.pop("mobile")

        internet_exit_catalog_countries_item_asns_item = cls(
            asn=asn,
            name=name,
            mobile=mobile,
        )

        internet_exit_catalog_countries_item_asns_item.additional_properties = d
        return internet_exit_catalog_countries_item_asns_item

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
