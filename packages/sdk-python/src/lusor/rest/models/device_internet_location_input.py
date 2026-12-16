from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define

from ..models.device_internet_location_input_network import DeviceInternetLocationInputNetwork
from ..types import UNSET, Unset

T = TypeVar("T", bound="DeviceInternetLocationInput")


@_attrs_define
class DeviceInternetLocationInput:
    """
    Attributes:
        country (str): ISO 3166-1 alpha-2; trimmed and lowercased.
        network (DeviceInternetLocationInputNetwork | Unset): Omit to keep the phone's current network.
        state (None | str | Unset): A state's place name, letters only (e.g. `washington`), trimmed and lowercased; null
            for none. Omit both `state` and `city` to keep them while the country stays the same; `city: null` without
            `state` clears both.
        city (None | str | Unset): A city in `state`, letters only (e.g. `seattle`), trimmed and lowercased; null for
            none. Sending only `state` sets `city` to null.
        asn (int | None | Unset): The network operator's AS number, on either network; null for none. Omit to keep it
            while the country and network stay the same.
    """

    country: str
    network: DeviceInternetLocationInputNetwork | Unset = UNSET
    state: None | str | Unset = UNSET
    city: None | str | Unset = UNSET
    asn: int | None | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        country = self.country

        network: str | Unset = UNSET
        if not isinstance(self.network, Unset):
            network = self.network.value

        state: None | str | Unset
        if isinstance(self.state, Unset):
            state = UNSET
        else:
            state = self.state

        city: None | str | Unset
        if isinstance(self.city, Unset):
            city = UNSET
        else:
            city = self.city

        asn: int | None | Unset
        if isinstance(self.asn, Unset):
            asn = UNSET
        else:
            asn = self.asn

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "country": country,
            }
        )
        if network is not UNSET:
            field_dict["network"] = network
        if state is not UNSET:
            field_dict["state"] = state
        if city is not UNSET:
            field_dict["city"] = city
        if asn is not UNSET:
            field_dict["asn"] = asn

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        country = d.pop("country")

        _network = d.pop("network", UNSET)
        network: DeviceInternetLocationInputNetwork | Unset
        if isinstance(_network, Unset):
            network = UNSET
        else:
            network = DeviceInternetLocationInputNetwork(_network)

        def _parse_state(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        state = _parse_state(d.pop("state", UNSET))

        def _parse_city(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        city = _parse_city(d.pop("city", UNSET))

        def _parse_asn(data: object) -> int | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(int | None | Unset, data)

        asn = _parse_asn(d.pop("asn", UNSET))

        device_internet_location_input = cls(
            country=country,
            network=network,
            state=state,
            city=city,
            asn=asn,
        )

        return device_internet_location_input
