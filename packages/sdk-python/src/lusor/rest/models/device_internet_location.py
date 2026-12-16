from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_internet_location_applied import DeviceInternetLocationApplied
from ..models.device_internet_location_exit_observed_status import DeviceInternetLocationExitObservedStatus
from ..models.device_internet_location_generation_at_status import DeviceInternetLocationGenerationAtStatus
from ..models.device_internet_location_network import DeviceInternetLocationNetwork
from ..models.device_internet_location_route import DeviceInternetLocationRoute

if TYPE_CHECKING:
    from ..models.device_internet_location_exit_observed_type_1 import DeviceInternetLocationExitObservedType1
    from ..models.device_static_ip import DeviceStaticIp


T = TypeVar("T", bound="DeviceInternetLocation")


@_attrs_define
class DeviceInternetLocation:
    """
    Attributes:
        country (str): ISO 3166-1 alpha-2, lowercase.
        generation (int | None): Changes each time the phone's route changes; null until it has one.
        applied (DeviceInternetLocationApplied):
        network (DeviceInternetLocationNetwork):
        state (None | str): The exit state's place name, or null for none.
        city (None | str): The exit city in `state`, or null for none.
        asn (int | None): The network operator's AS number the exit is pinned to, or null for none. Null on a static IP.
        route (DeviceInternetLocationRoute):
        static (DeviceStaticIp | None):
        exit_observed (DeviceInternetLocationExitObservedType1 | None): The latest exit the Lusor Internet gateway
            reported for the phone, or null for none. An exit whose `generation` is below the phone's `generation` belongs
            to an earlier location.
        exit_observed_status (DeviceInternetLocationExitObservedStatus): `unavailable` when the exit or the phone's
            static IP could not be read, so `exitObserved` can't tell whether the phone is connecting.
        generation_at (datetime.datetime | None): When the phone's current `generation` began, or null when it isn't
            known.
        generation_at_status (DeviceInternetLocationGenerationAtStatus): `unavailable` when that time could not be read.
    """

    country: str
    generation: int | None
    applied: DeviceInternetLocationApplied
    network: DeviceInternetLocationNetwork
    state: None | str
    city: None | str
    asn: int | None
    route: DeviceInternetLocationRoute
    static: DeviceStaticIp | None
    exit_observed: DeviceInternetLocationExitObservedType1 | None
    exit_observed_status: DeviceInternetLocationExitObservedStatus
    generation_at: datetime.datetime | None
    generation_at_status: DeviceInternetLocationGenerationAtStatus
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.device_internet_location_exit_observed_type_1 import DeviceInternetLocationExitObservedType1  # noqa: PLC0415
        from ..models.device_static_ip import DeviceStaticIp  # noqa: PLC0415

        country = self.country

        generation: int | None
        generation = self.generation

        applied = self.applied.value

        network = self.network.value

        state: None | str
        state = self.state

        city: None | str
        city = self.city

        asn: int | None
        asn = self.asn

        route = self.route.value

        static: dict[str, Any] | None
        if isinstance(self.static, DeviceStaticIp):
            static = self.static.to_dict()
        else:
            static = self.static

        exit_observed: dict[str, Any] | None
        if isinstance(self.exit_observed, DeviceInternetLocationExitObservedType1):
            exit_observed = self.exit_observed.to_dict()
        else:
            exit_observed = self.exit_observed

        exit_observed_status = self.exit_observed_status.value

        generation_at: None | str
        if isinstance(self.generation_at, datetime.datetime):
            generation_at = self.generation_at.isoformat()
        else:
            generation_at = self.generation_at

        generation_at_status = self.generation_at_status.value

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "country": country,
                "generation": generation,
                "applied": applied,
                "network": network,
                "state": state,
                "city": city,
                "asn": asn,
                "route": route,
                "static": static,
                "exitObserved": exit_observed,
                "exitObservedStatus": exit_observed_status,
                "generationAt": generation_at,
                "generationAtStatus": generation_at_status,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_internet_location_exit_observed_type_1 import DeviceInternetLocationExitObservedType1  # noqa: PLC0415
        from ..models.device_static_ip import DeviceStaticIp  # noqa: PLC0415

        d = dict(src_dict)
        country = d.pop("country")

        def _parse_generation(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        generation = _parse_generation(d.pop("generation"))

        applied = DeviceInternetLocationApplied(d.pop("applied"))

        network = DeviceInternetLocationNetwork(d.pop("network"))

        def _parse_state(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        state = _parse_state(d.pop("state"))

        def _parse_city(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        city = _parse_city(d.pop("city"))

        def _parse_asn(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        asn = _parse_asn(d.pop("asn"))

        route = DeviceInternetLocationRoute(d.pop("route"))

        def _parse_static(data: object) -> DeviceStaticIp | None:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                static_type_0 = DeviceStaticIp.from_dict(data)

                return static_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(DeviceStaticIp | None, data)

        static = _parse_static(d.pop("static"))

        def _parse_exit_observed(data: object) -> DeviceInternetLocationExitObservedType1 | None:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                exit_observed_type_1 = DeviceInternetLocationExitObservedType1.from_dict(data)

                return exit_observed_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(DeviceInternetLocationExitObservedType1 | None, data)

        exit_observed = _parse_exit_observed(d.pop("exitObserved"))

        exit_observed_status = DeviceInternetLocationExitObservedStatus(d.pop("exitObservedStatus"))

        def _parse_generation_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                generation_at_type_0 = datetime.datetime.fromisoformat(data)

                return generation_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        generation_at = _parse_generation_at(d.pop("generationAt"))

        generation_at_status = DeviceInternetLocationGenerationAtStatus(d.pop("generationAtStatus"))

        device_internet_location = cls(
            country=country,
            generation=generation,
            applied=applied,
            network=network,
            state=state,
            city=city,
            asn=asn,
            route=route,
            static=static,
            exit_observed=exit_observed,
            exit_observed_status=exit_observed_status,
            generation_at=generation_at,
            generation_at_status=generation_at_status,
        )

        device_internet_location.additional_properties = d
        return device_internet_location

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
