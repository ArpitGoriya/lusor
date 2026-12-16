from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.internet_exit_catalog_countries_item_asns_item import InternetExitCatalogCountriesItemAsnsItem
    from ..models.internet_exit_catalog_countries_item_states_item import InternetExitCatalogCountriesItemStatesItem


T = TypeVar("T", bound="InternetExitCatalogCountriesItem")


@_attrs_define
class InternetExitCatalogCountriesItem:
    """
    Attributes:
        code (str): ISO 3166-1 alpha-2, lowercase.
        name (str):
        asns (list[InternetExitCatalogCountriesItemAsnsItem]): The network operators the exit can be pinned to.
        states (list[InternetExitCatalogCountriesItemStatesItem]):
    """

    code: str
    name: str
    asns: list[InternetExitCatalogCountriesItemAsnsItem]
    states: list[InternetExitCatalogCountriesItemStatesItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        code = self.code

        name = self.name

        asns = []
        for asns_item_data in self.asns:
            asns_item = asns_item_data.to_dict()
            asns.append(asns_item)

        states = []
        for states_item_data in self.states:
            states_item = states_item_data.to_dict()
            states.append(states_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "code": code,
                "name": name,
                "asns": asns,
                "states": states,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.internet_exit_catalog_countries_item_asns_item import InternetExitCatalogCountriesItemAsnsItem  # noqa: PLC0415
        from ..models.internet_exit_catalog_countries_item_states_item import InternetExitCatalogCountriesItemStatesItem  # noqa: PLC0415

        d = dict(src_dict)
        code = d.pop("code")

        name = d.pop("name")

        asns = []
        _asns = d.pop("asns")
        for asns_item_data in _asns:
            asns_item = InternetExitCatalogCountriesItemAsnsItem.from_dict(asns_item_data)

            asns.append(asns_item)

        states = []
        _states = d.pop("states")
        for states_item_data in _states:
            states_item = InternetExitCatalogCountriesItemStatesItem.from_dict(states_item_data)

            states.append(states_item)

        internet_exit_catalog_countries_item = cls(
            code=code,
            name=name,
            asns=asns,
            states=states,
        )

        internet_exit_catalog_countries_item.additional_properties = d
        return internet_exit_catalog_countries_item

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
