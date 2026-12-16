from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="DeviceGeoInput")


@_attrs_define
class DeviceGeoInput:
    """
    Attributes:
        latitude (float): Degrees, WGS84. Stored to six decimals.
        longitude (float): Degrees, WGS84. Stored to six decimals.
        timezone (str): IANA zone name, for example `Europe/Paris`.
    """

    latitude: float
    longitude: float
    timezone: str

    def to_dict(self) -> dict[str, Any]:
        latitude = self.latitude

        longitude = self.longitude

        timezone = self.timezone

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "latitude": latitude,
                "longitude": longitude,
                "timezone": timezone,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        latitude = d.pop("latitude")

        longitude = d.pop("longitude")

        timezone = d.pop("timezone")

        device_geo_input = cls(
            latitude=latitude,
            longitude=longitude,
            timezone=timezone,
        )

        return device_geo_input
