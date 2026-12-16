from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.notification_settings_packages_item import NotificationSettingsPackagesItem
    from ..models.notification_settings_status_type_0 import NotificationSettingsStatusType0


T = TypeVar("T", bound="NotificationSettings")


@_attrs_define
class NotificationSettings:
    """
    Attributes:
        device_id (str):
        enabled (bool): Whether the phone forwards notifications at all.
        packages (list[NotificationSettingsPackagesItem]): The apps whose notifications are forwarded.
        revision (int):
        updated_at (datetime.datetime | None):
        status (None | NotificationSettingsStatusType0): The phone's own report, or null when it is offline or has not
            reported.
    """

    device_id: str
    enabled: bool
    packages: list[NotificationSettingsPackagesItem]
    revision: int
    updated_at: datetime.datetime | None
    status: None | NotificationSettingsStatusType0
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.notification_settings_status_type_0 import NotificationSettingsStatusType0  # noqa: PLC0415

        device_id = self.device_id

        enabled = self.enabled

        packages = []
        for packages_item_data in self.packages:
            packages_item = packages_item_data.to_dict()
            packages.append(packages_item)

        revision = self.revision

        updated_at: None | str
        if isinstance(self.updated_at, datetime.datetime):
            updated_at = self.updated_at.isoformat()
        else:
            updated_at = self.updated_at

        status: dict[str, Any] | None
        if isinstance(self.status, NotificationSettingsStatusType0):
            status = self.status.to_dict()
        else:
            status = self.status

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "deviceId": device_id,
                "enabled": enabled,
                "packages": packages,
                "revision": revision,
                "updatedAt": updated_at,
                "status": status,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.notification_settings_packages_item import NotificationSettingsPackagesItem  # noqa: PLC0415
        from ..models.notification_settings_status_type_0 import NotificationSettingsStatusType0  # noqa: PLC0415

        d = dict(src_dict)
        device_id = d.pop("deviceId")

        enabled = d.pop("enabled")

        packages = []
        _packages = d.pop("packages")
        for packages_item_data in _packages:
            packages_item = NotificationSettingsPackagesItem.from_dict(packages_item_data)

            packages.append(packages_item)

        revision = d.pop("revision")

        def _parse_updated_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                updated_at_type_0 = datetime.datetime.fromisoformat(data)

                return updated_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        updated_at = _parse_updated_at(d.pop("updatedAt"))

        def _parse_status(data: object) -> None | NotificationSettingsStatusType0:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                status_type_0 = NotificationSettingsStatusType0.from_dict(data)

                return status_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | NotificationSettingsStatusType0, data)

        status = _parse_status(d.pop("status"))

        notification_settings = cls(
            device_id=device_id,
            enabled=enabled,
            packages=packages,
            revision=revision,
            updated_at=updated_at,
            status=status,
        )

        notification_settings.additional_properties = d
        return notification_settings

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
