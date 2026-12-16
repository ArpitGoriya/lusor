from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.internet_exit_catalog_countries_item import InternetExitCatalogCountriesItem


T = TypeVar("T", bound="InternetExitCatalog")


@_attrs_define
class InternetExitCatalog:
    """
    Attributes:
        countries (list[InternetExitCatalogCountriesItem]):
    """

    countries: list[InternetExitCatalogCountriesItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        countries = []
        for countries_item_data in self.countries:
            countries_item = countries_item_data.to_dict()
            countries.append(countries_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "countries": countries,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.internet_exit_catalog_countries_item import InternetExitCatalogCountriesItem  # noqa: PLC0415

        d = dict(src_dict)
        countries = []
        _countries = d.pop("countries")
        for countries_item_data in _countries:
            countries_item = InternetExitCatalogCountriesItem.from_dict(countries_item_data)

            countries.append(countries_item)

        internet_exit_catalog = cls(
            countries=countries,
        )

        internet_exit_catalog.additional_properties = d
        return internet_exit_catalog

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
