from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="IosCatalogApp")


@_attrs_define
class IosCatalogApp:
    """
    Attributes:
        bundle_id (str): The iOS bundle id; send it as `package` to `POST …/installs`.
        track_id (int): The App Store id; send it as `appStoreId`.
        name (str):
        developer (str):
        icon_url (None | str):
        version (None | str):
        category (None | str):
        supported (bool): Whether the app can be installed on a Cloud iPhone.
        notes (None | str): Why the app is unsupported, or what doesn't work in it on a Cloud iPhone.
    """

    bundle_id: str
    track_id: int
    name: str
    developer: str
    icon_url: None | str
    version: None | str
    category: None | str
    supported: bool
    notes: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        bundle_id = self.bundle_id

        track_id = self.track_id

        name = self.name

        developer = self.developer

        icon_url: None | str
        icon_url = self.icon_url

        version: None | str
        version = self.version

        category: None | str
        category = self.category

        supported = self.supported

        notes: None | str
        notes = self.notes

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "bundleId": bundle_id,
                "trackId": track_id,
                "name": name,
                "developer": developer,
                "iconUrl": icon_url,
                "version": version,
                "category": category,
                "supported": supported,
                "notes": notes,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        bundle_id = d.pop("bundleId")

        track_id = d.pop("trackId")

        name = d.pop("name")

        developer = d.pop("developer")

        def _parse_icon_url(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        icon_url = _parse_icon_url(d.pop("iconUrl"))

        def _parse_version(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        version = _parse_version(d.pop("version"))

        def _parse_category(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        category = _parse_category(d.pop("category"))

        supported = d.pop("supported")

        def _parse_notes(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        notes = _parse_notes(d.pop("notes"))

        ios_catalog_app = cls(
            bundle_id=bundle_id,
            track_id=track_id,
            name=name,
            developer=developer,
            icon_url=icon_url,
            version=version,
            category=category,
            supported=supported,
            notes=notes,
        )

        ios_catalog_app.additional_properties = d
        return ios_catalog_app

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
