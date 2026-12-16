from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.installed_app import InstalledApp


T = TypeVar("T", bound="InstalledApps")


@_attrs_define
class InstalledApps:
    """
    Attributes:
        apps (list[InstalledApp]):
        unsupported (bool | Unset): `true` when this iPhone can't list its apps yet; `apps` is then
            empty. Absent when the list is complete.
        note (str | Unset): Why the list is unavailable, when `unsupported` is `true`.
    """

    apps: list[InstalledApp]
    unsupported: bool | Unset = UNSET
    note: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        apps = []
        for apps_item_data in self.apps:
            apps_item = apps_item_data.to_dict()
            apps.append(apps_item)

        unsupported = self.unsupported

        note = self.note

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "apps": apps,
            }
        )
        if unsupported is not UNSET:
            field_dict["unsupported"] = unsupported
        if note is not UNSET:
            field_dict["note"] = note

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.installed_app import InstalledApp  # noqa: PLC0415

        d = dict(src_dict)
        apps = []
        _apps = d.pop("apps")
        for apps_item_data in _apps:
            apps_item = InstalledApp.from_dict(apps_item_data)

            apps.append(apps_item)

        unsupported = d.pop("unsupported", UNSET)

        note = d.pop("note", UNSET)

        installed_apps = cls(
            apps=apps,
            unsupported=unsupported,
            note=note,
        )

        installed_apps.additional_properties = d
        return installed_apps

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
