from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.payg_device_create_request_gps import PaygDeviceCreateRequestGps


T = TypeVar("T", bound="PaygDeviceCreateRequest")


@_attrs_define
class PaygDeviceCreateRequest:
    """
    Attributes:
        name (str | Unset): Optional display name for the phone.
        gps (PaygDeviceCreateRequestGps | Unset): Optional US GPS coordinates. Defaults to New York when omitted.
        timezone (str | Unset): Optional US IANA timezone (for example, `America/New_York`).
    """

    name: str | Unset = UNSET
    gps: PaygDeviceCreateRequestGps | Unset = UNSET
    timezone: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        name = self.name

        gps: dict[str, Any] | Unset = UNSET
        if not isinstance(self.gps, Unset):
            gps = self.gps.to_dict()

        timezone = self.timezone

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if name is not UNSET:
            field_dict["name"] = name
        if gps is not UNSET:
            field_dict["gps"] = gps
        if timezone is not UNSET:
            field_dict["timezone"] = timezone

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.payg_device_create_request_gps import PaygDeviceCreateRequestGps  # noqa: PLC0415

        d = dict(src_dict)
        name = d.pop("name", UNSET)

        _gps = d.pop("gps", UNSET)
        gps: PaygDeviceCreateRequestGps | Unset
        if isinstance(_gps, Unset):
            gps = UNSET
        else:
            gps = PaygDeviceCreateRequestGps.from_dict(_gps)

        timezone = d.pop("timezone", UNSET)

        payg_device_create_request = cls(
            name=name,
            gps=gps,
            timezone=timezone,
        )

        return payg_device_create_request
