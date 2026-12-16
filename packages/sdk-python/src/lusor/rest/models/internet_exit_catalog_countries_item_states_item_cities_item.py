from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="InternetExitCatalogCountriesItemStatesItemCitiesItem")


@_attrs_define
class InternetExitCatalogCountriesItemStatesItemCitiesItem:
    """
    Attributes:
        token (str): The value to send as `city`.
        name (str):
        few_addresses (bool | Unset): Present when the city has few exit addresses: phones
            pinned there may share one IP with other customers'
            phones. Absent otherwise.
    """

    token: str
    name: str
    few_addresses: bool | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        token = self.token

        name = self.name

        few_addresses = self.few_addresses

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "token": token,
                "name": name,
            }
        )
        if few_addresses is not UNSET:
            field_dict["fewAddresses"] = few_addresses

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        token = d.pop("token")

        name = d.pop("name")

        few_addresses = d.pop("fewAddresses", UNSET)

        internet_exit_catalog_countries_item_states_item_cities_item = cls(
            token=token,
            name=name,
            few_addresses=few_addresses,
        )

        internet_exit_catalog_countries_item_states_item_cities_item.additional_properties = d
        return internet_exit_catalog_countries_item_states_item_cities_item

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
