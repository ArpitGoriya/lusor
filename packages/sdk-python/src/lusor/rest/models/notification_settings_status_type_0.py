from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="NotificationSettingsStatusType0")


@_attrs_define
class NotificationSettingsStatusType0:
    """The phone's own report, or null when it is offline or has not reported.

    Attributes:
        supported (bool):
        access_granted (bool | None):
        listener_connected (bool | None):
        config_revision (int | None):
    """

    supported: bool
    access_granted: bool | None
    listener_connected: bool | None
    config_revision: int | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        supported = self.supported

        access_granted: bool | None
        access_granted = self.access_granted

        listener_connected: bool | None
        listener_connected = self.listener_connected

        config_revision: int | None
        config_revision = self.config_revision

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "supported": supported,
                "accessGranted": access_granted,
                "listenerConnected": listener_connected,
                "configRevision": config_revision,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        supported = d.pop("supported")

        def _parse_access_granted(data: object) -> bool | None:
            if data is None:
                return data
            return cast(bool | None, data)

        access_granted = _parse_access_granted(d.pop("accessGranted"))

        def _parse_listener_connected(data: object) -> bool | None:
            if data is None:
                return data
            return cast(bool | None, data)

        listener_connected = _parse_listener_connected(d.pop("listenerConnected"))

        def _parse_config_revision(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        config_revision = _parse_config_revision(d.pop("configRevision"))

        notification_settings_status_type_0 = cls(
            supported=supported,
            access_granted=access_granted,
            listener_connected=listener_connected,
            config_revision=config_revision,
        )

        notification_settings_status_type_0.additional_properties = d
        return notification_settings_status_type_0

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
