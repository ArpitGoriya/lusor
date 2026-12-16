from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_geo_mode import DeviceGeoMode

if TYPE_CHECKING:
    from ..models.device_geo_apply_type_0 import DeviceGeoApplyType0


T = TypeVar("T", bound="DeviceGeo")


@_attrs_define
class DeviceGeo:
    """
    Attributes:
        mode (DeviceGeoMode): `auto` follows the Internet exit IP; `override` is a value set with `PUT /geo`.
        latitude (float | None): The latitude the phone was last given; null when none is known yet.
        longitude (float | None):
        timezone (None | str):
        apply (DeviceGeoApplyType0 | None): Override mode only. Whether the phone has been given the override.
    """

    mode: DeviceGeoMode
    latitude: float | None
    longitude: float | None
    timezone: None | str
    apply: DeviceGeoApplyType0 | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.device_geo_apply_type_0 import DeviceGeoApplyType0  # noqa: PLC0415

        mode = self.mode.value

        latitude: float | None
        latitude = self.latitude

        longitude: float | None
        longitude = self.longitude

        timezone: None | str
        timezone = self.timezone

        apply: dict[str, Any] | None
        if isinstance(self.apply, DeviceGeoApplyType0):
            apply = self.apply.to_dict()
        else:
            apply = self.apply

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "mode": mode,
                "latitude": latitude,
                "longitude": longitude,
                "timezone": timezone,
                "apply": apply,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_geo_apply_type_0 import DeviceGeoApplyType0  # noqa: PLC0415

        d = dict(src_dict)
        mode = DeviceGeoMode(d.pop("mode"))

        def _parse_latitude(data: object) -> float | None:
            if data is None:
                return data
            return cast(float | None, data)

        latitude = _parse_latitude(d.pop("latitude"))

        def _parse_longitude(data: object) -> float | None:
            if data is None:
                return data
            return cast(float | None, data)

        longitude = _parse_longitude(d.pop("longitude"))

        def _parse_timezone(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        timezone = _parse_timezone(d.pop("timezone"))

        def _parse_apply(data: object) -> DeviceGeoApplyType0 | None:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                apply_type_0 = DeviceGeoApplyType0.from_dict(data)

                return apply_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(DeviceGeoApplyType0 | None, data)

        apply = _parse_apply(d.pop("apply"))

        device_geo = cls(
            mode=mode,
            latitude=latitude,
            longitude=longitude,
            timezone=timezone,
            apply=apply,
        )

        device_geo.additional_properties = d
        return device_geo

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
