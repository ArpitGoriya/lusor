from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="DeviceIpRotationInput")


@_attrs_define
class DeviceIpRotationInput:
    """
    Attributes:
        interval_secs (int | None): `300`, `900`, `3600`, `21600` or `86400` seconds, or `null` for only when you ask.
    """

    interval_secs: int | None

    def to_dict(self) -> dict[str, Any]:
        interval_secs: int | None
        interval_secs = self.interval_secs

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "intervalSecs": interval_secs,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)

        def _parse_interval_secs(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        interval_secs = _parse_interval_secs(d.pop("intervalSecs"))

        device_ip_rotation_input = cls(
            interval_secs=interval_secs,
        )

        return device_ip_rotation_input
