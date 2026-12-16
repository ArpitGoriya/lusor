from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="DeviceLanguageInput")


@_attrs_define
class DeviceLanguageInput:
    """
    Attributes:
        language (str): ISO 639 language code, e.g. `de`. Example: de.
        country (str | Unset): Optional ISO 3166-1 alpha-2 region, e.g. `DE`. Example: DE.
    """

    language: str
    country: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        language = self.language

        country = self.country

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "language": language,
            }
        )
        if country is not UNSET:
            field_dict["country"] = country

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        language = d.pop("language")

        country = d.pop("country", UNSET)

        device_language_input = cls(
            language=language,
            country=country,
        )

        return device_language_input
