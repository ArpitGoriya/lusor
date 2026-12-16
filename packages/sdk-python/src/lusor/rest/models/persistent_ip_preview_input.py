from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="PersistentIpPreviewInput")


@_attrs_define
class PersistentIpPreviewInput:
    """
    Attributes:
        country (str):
    """

    country: str

    def to_dict(self) -> dict[str, Any]:
        country = self.country

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "country": country,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        country = d.pop("country")

        persistent_ip_preview_input = cls(
            country=country,
        )

        return persistent_ip_preview_input
