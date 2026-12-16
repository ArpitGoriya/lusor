from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_static_ip_state import DeviceStaticIpState

T = TypeVar("T", bound="DeviceStaticIp")


@_attrs_define
class DeviceStaticIp:
    """
    Attributes:
        state (DeviceStaticIpState):
        country (None | str): ISO 3166-1 alpha-2, lowercase.
        public_ip (None | str): The address the phone's traffic exits from.
        expires_at (datetime.datetime | None): End of the paid term.
    """

    state: DeviceStaticIpState
    country: None | str
    public_ip: None | str
    expires_at: datetime.datetime | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        state = self.state.value

        country: None | str
        country = self.country

        public_ip: None | str
        public_ip = self.public_ip

        expires_at: None | str
        if isinstance(self.expires_at, datetime.datetime):
            expires_at = self.expires_at.isoformat()
        else:
            expires_at = self.expires_at

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "state": state,
                "country": country,
                "publicIp": public_ip,
                "expiresAt": expires_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        state = DeviceStaticIpState(d.pop("state"))

        def _parse_country(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        country = _parse_country(d.pop("country"))

        def _parse_public_ip(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        public_ip = _parse_public_ip(d.pop("publicIp"))

        def _parse_expires_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                expires_at_type_0 = datetime.datetime.fromisoformat(data)

                return expires_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        expires_at = _parse_expires_at(d.pop("expiresAt"))

        device_static_ip = cls(
            state=state,
            country=country,
            public_ip=public_ip,
            expires_at=expires_at,
        )

        device_static_ip.additional_properties = d
        return device_static_ip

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
