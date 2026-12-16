from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="ListInternetLocationsResponse200Data")


@_attrs_define
class ListInternetLocationsResponse200Data:
    """
    Attributes:
        persistent (list[str]):
        rotating (list[str]):
    """

    persistent: list[str]
    rotating: list[str]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        persistent = self.persistent

        rotating = self.rotating

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "persistent": persistent,
                "rotating": rotating,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        persistent = cast(list[str], d.pop("persistent"))

        rotating = cast(list[str], d.pop("rotating"))

        list_internet_locations_response_200_data = cls(
            persistent=persistent,
            rotating=rotating,
        )

        list_internet_locations_response_200_data.additional_properties = d
        return list_internet_locations_response_200_data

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
