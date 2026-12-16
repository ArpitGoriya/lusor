from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.number_order_catalog_countries_item_term import NumberOrderCatalogCountriesItemTerm
from ..models.number_order_country import NumberOrderCountry

T = TypeVar("T", bound="NumberOrderCatalogCountriesItem")


@_attrs_define
class NumberOrderCatalogCountriesItem:
    """
    Attributes:
        country (NumberOrderCountry):
        label (str):
        term (NumberOrderCatalogCountriesItemTerm):
    """

    country: NumberOrderCountry
    label: str
    term: NumberOrderCatalogCountriesItemTerm
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        country = self.country.value

        label = self.label

        term = self.term.value

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "country": country,
                "label": label,
                "term": term,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        country = NumberOrderCountry(d.pop("country"))

        label = d.pop("label")

        term = NumberOrderCatalogCountriesItemTerm(d.pop("term"))

        number_order_catalog_countries_item = cls(
            country=country,
            label=label,
            term=term,
        )

        number_order_catalog_countries_item.additional_properties = d
        return number_order_catalog_countries_item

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
