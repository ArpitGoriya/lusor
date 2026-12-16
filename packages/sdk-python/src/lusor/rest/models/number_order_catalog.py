from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.number_order_catalog_countries_item import NumberOrderCatalogCountriesItem


T = TypeVar("T", bound="NumberOrderCatalog")


@_attrs_define
class NumberOrderCatalog:
    """
    Attributes:
        countries (list[NumberOrderCatalogCountriesItem]):
    """

    countries: list[NumberOrderCatalogCountriesItem]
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
        from ..models.number_order_catalog_countries_item import NumberOrderCatalogCountriesItem  # noqa: PLC0415

        d = dict(src_dict)
        countries = []
        _countries = d.pop("countries")
        for countries_item_data in _countries:
            countries_item = NumberOrderCatalogCountriesItem.from_dict(countries_item_data)

            countries.append(countries_item)

        number_order_catalog = cls(
            countries=countries,
        )

        number_order_catalog.additional_properties = d
        return number_order_catalog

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
