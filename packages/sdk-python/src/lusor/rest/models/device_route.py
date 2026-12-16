from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_route_kind import DeviceRouteKind

T = TypeVar("T", bound="DeviceRoute")


@_attrs_define
class DeviceRoute:
    """
    Attributes:
        kind (DeviceRouteKind): `mac` is Lusor for Mac, `linux_cli` the Linux CLI, `webusb` a browser
            tab over USB, `lusor_link` Lusor AI and Lusor Link through Lusor's
            servers, and `android` an Android phone's own connection.
        connected (bool):
        last_seen_at (datetime.datetime | None):
        attention (None | str): Why this route can't drive the phone now: `paused` when Lusor for
            Mac is paused on the Mac, `disabled` when the route is in the
            phone's `disabledRoutes`; null when it can.
    """

    kind: DeviceRouteKind
    connected: bool
    last_seen_at: datetime.datetime | None
    attention: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        kind = self.kind.value

        connected = self.connected

        last_seen_at: None | str
        if isinstance(self.last_seen_at, datetime.datetime):
            last_seen_at = self.last_seen_at.isoformat()
        else:
            last_seen_at = self.last_seen_at

        attention: None | str
        attention = self.attention

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "kind": kind,
                "connected": connected,
                "lastSeenAt": last_seen_at,
                "attention": attention,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        kind = DeviceRouteKind(d.pop("kind"))

        connected = d.pop("connected")

        def _parse_last_seen_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                last_seen_at_type_0 = datetime.datetime.fromisoformat(data)

                return last_seen_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        last_seen_at = _parse_last_seen_at(d.pop("lastSeenAt"))

        def _parse_attention(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        attention = _parse_attention(d.pop("attention"))

        device_route = cls(
            kind=kind,
            connected=connected,
            last_seen_at=last_seen_at,
            attention=attention,
        )

        device_route.additional_properties = d
        return device_route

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
