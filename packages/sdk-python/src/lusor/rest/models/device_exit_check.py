from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_exit_check_state import DeviceExitCheckState

T = TypeVar("T", bound="DeviceExitCheck")


@_attrs_define
class DeviceExitCheck:
    """One check, on the phone, of where its traffic exits. Fields other than `state` and `checkedAt` are null when
    unknown.

        Attributes:
            state (DeviceExitCheckState): `pending`: the check is running. `connected`: the phone read its
                IP. `failing`: no traffic passed. `inconclusive`: the reading was
                unusable.
            checked_at (datetime.datetime): When the check started.
            ip (None | str):
            city (None | str):
            region (None | str):
            country (None | str): ISO 3166-1 alpha-2, uppercase.
            asn (None | str): The network's AS number, as `AS<number>`.
            org (None | str): The network's name.
            timezone (None | str):
            gateway_observed_at (datetime.datetime | None): Set when the phone's own check was `inconclusive` and `ip`,
                `country` and `timezone` are Lusor's view of the phone's current
                exit instead: when Lusor saw it. Null otherwise.
    """

    state: DeviceExitCheckState
    checked_at: datetime.datetime
    ip: None | str
    city: None | str
    region: None | str
    country: None | str
    asn: None | str
    org: None | str
    timezone: None | str
    gateway_observed_at: datetime.datetime | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        state = self.state.value

        checked_at = self.checked_at.isoformat()

        ip: None | str
        ip = self.ip

        city: None | str
        city = self.city

        region: None | str
        region = self.region

        country: None | str
        country = self.country

        asn: None | str
        asn = self.asn

        org: None | str
        org = self.org

        timezone: None | str
        timezone = self.timezone

        gateway_observed_at: None | str
        if isinstance(self.gateway_observed_at, datetime.datetime):
            gateway_observed_at = self.gateway_observed_at.isoformat()
        else:
            gateway_observed_at = self.gateway_observed_at

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "state": state,
                "checkedAt": checked_at,
                "ip": ip,
                "city": city,
                "region": region,
                "country": country,
                "asn": asn,
                "org": org,
                "timezone": timezone,
                "gatewayObservedAt": gateway_observed_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        state = DeviceExitCheckState(d.pop("state"))

        checked_at = datetime.datetime.fromisoformat(d.pop("checkedAt"))

        def _parse_ip(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        ip = _parse_ip(d.pop("ip"))

        def _parse_city(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        city = _parse_city(d.pop("city"))

        def _parse_region(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        region = _parse_region(d.pop("region"))

        def _parse_country(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        country = _parse_country(d.pop("country"))

        def _parse_asn(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        asn = _parse_asn(d.pop("asn"))

        def _parse_org(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        org = _parse_org(d.pop("org"))

        def _parse_timezone(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        timezone = _parse_timezone(d.pop("timezone"))

        def _parse_gateway_observed_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                gateway_observed_at_type_0 = datetime.datetime.fromisoformat(data)

                return gateway_observed_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        gateway_observed_at = _parse_gateway_observed_at(d.pop("gatewayObservedAt"))

        device_exit_check = cls(
            state=state,
            checked_at=checked_at,
            ip=ip,
            city=city,
            region=region,
            country=country,
            asn=asn,
            org=org,
            timezone=timezone,
            gateway_observed_at=gateway_observed_at,
        )

        device_exit_check.additional_properties = d
        return device_exit_check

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
