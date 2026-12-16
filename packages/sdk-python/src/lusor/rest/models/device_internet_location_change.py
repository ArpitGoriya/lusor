from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_internet_location_change_applied import DeviceInternetLocationChangeApplied
from ..models.device_internet_location_change_network import DeviceInternetLocationChangeNetwork
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.device_internet_location_change_warning import DeviceInternetLocationChangeWarning


T = TypeVar("T", bound="DeviceInternetLocationChange")


@_attrs_define
class DeviceInternetLocationChange:
    """
    Attributes:
        country (str):
        generation (int | None):
        applied (DeviceInternetLocationChangeApplied):
        network (DeviceInternetLocationChangeNetwork):
        state (None | str):
        city (None | str):
        asn (int | None): The network operator's AS number the exit is pinned to, or null for none.
        changed (bool): True when the request moved the phone's route to a new `generation`. False when the phone
            already had this location, and on every `applied: pending` answer, even one that changed the saved location.
        warning (DeviceInternetLocationChangeWarning | Unset): Present when a change of an active Lusor Internet route
            that pins a city and an `asn` got no exit within 60 seconds, by exit reads that succeeded. The location is
            saved.
    """

    country: str
    generation: int | None
    applied: DeviceInternetLocationChangeApplied
    network: DeviceInternetLocationChangeNetwork
    state: None | str
    city: None | str
    asn: int | None
    changed: bool
    warning: DeviceInternetLocationChangeWarning | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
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

        changed = self.changed

        warning: dict[str, Any] | Unset = UNSET
        if not isinstance(self.warning, Unset):
            warning = self.warning.to_dict()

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
                "changed": changed,
            }
        )
        if warning is not UNSET:
            field_dict["warning"] = warning

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_internet_location_change_warning import DeviceInternetLocationChangeWarning  # noqa: PLC0415

        d = dict(src_dict)
        country = d.pop("country")

        def _parse_generation(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        generation = _parse_generation(d.pop("generation"))

        applied = DeviceInternetLocationChangeApplied(d.pop("applied"))

        network = DeviceInternetLocationChangeNetwork(d.pop("network"))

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

        changed = d.pop("changed")

        _warning = d.pop("warning", UNSET)
        warning: DeviceInternetLocationChangeWarning | Unset
        if isinstance(_warning, Unset):
            warning = UNSET
        else:
            warning = DeviceInternetLocationChangeWarning.from_dict(_warning)

        device_internet_location_change = cls(
            country=country,
            generation=generation,
            applied=applied,
            network=network,
            state=state,
            city=city,
            asn=asn,
            changed=changed,
            warning=warning,
        )

        device_internet_location_change.additional_properties = d
        return device_internet_location_change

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
