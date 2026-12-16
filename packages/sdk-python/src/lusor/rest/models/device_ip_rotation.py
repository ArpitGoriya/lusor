from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="DeviceIpRotation")


@_attrs_define
class DeviceIpRotation:
    """
    Attributes:
        interval_secs (int): The interval in seconds; 86400 when never set and when `onlyWhenAsked`.
        explicit (bool): True when an interval was set and its countdown runs.
        only_when_asked (bool): True when the phone takes a new IP only when you ask.
        next_change_at (datetime.datetime | None): When the next timed change is due, or null.
        last_change_at (datetime.datetime | None): When the last timed change happened, or null.
    """

    interval_secs: int
    explicit: bool
    only_when_asked: bool
    next_change_at: datetime.datetime | None
    last_change_at: datetime.datetime | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        interval_secs = self.interval_secs

        explicit = self.explicit

        only_when_asked = self.only_when_asked

        next_change_at: None | str
        if isinstance(self.next_change_at, datetime.datetime):
            next_change_at = self.next_change_at.isoformat()
        else:
            next_change_at = self.next_change_at

        last_change_at: None | str
        if isinstance(self.last_change_at, datetime.datetime):
            last_change_at = self.last_change_at.isoformat()
        else:
            last_change_at = self.last_change_at

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "intervalSecs": interval_secs,
                "explicit": explicit,
                "onlyWhenAsked": only_when_asked,
                "nextChangeAt": next_change_at,
                "lastChangeAt": last_change_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        interval_secs = d.pop("intervalSecs")

        explicit = d.pop("explicit")

        only_when_asked = d.pop("onlyWhenAsked")

        def _parse_next_change_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                next_change_at_type_0 = datetime.datetime.fromisoformat(data)

                return next_change_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        next_change_at = _parse_next_change_at(d.pop("nextChangeAt"))

        def _parse_last_change_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                last_change_at_type_0 = datetime.datetime.fromisoformat(data)

                return last_change_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        last_change_at = _parse_last_change_at(d.pop("lastChangeAt"))

        device_ip_rotation = cls(
            interval_secs=interval_secs,
            explicit=explicit,
            only_when_asked=only_when_asked,
            next_change_at=next_change_at,
            last_change_at=last_change_at,
        )

        device_ip_rotation.additional_properties = d
        return device_ip_rotation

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
