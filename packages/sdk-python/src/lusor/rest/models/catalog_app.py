from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="CatalogApp")


@_attrs_define
class CatalogApp:
    """
    Attributes:
        package (str):
        display_name (str):
        developer (None | str):
        category (None | str):
        version_code (str): Android version code, as a decimal string.
        version_name (None | str):
        icon_url (None | str): Public, unauthenticated, content-addressed icon path (`/v1/public/catalog-
            icons/{package}/{sha256}.{png|jpg|webp}`), relative to the API origin and cacheable for a year. Null when the
            icon is momentarily unavailable; the authenticated `GET /v1/catalog/apps/{package}/icon` still serves the
            current icon.
    """

    package: str
    display_name: str
    developer: None | str
    category: None | str
    version_code: str
    version_name: None | str
    icon_url: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        package = self.package

        display_name = self.display_name

        developer: None | str
        developer = self.developer

        category: None | str
        category = self.category

        version_code = self.version_code

        version_name: None | str
        version_name = self.version_name

        icon_url: None | str
        icon_url = self.icon_url

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "package": package,
                "display_name": display_name,
                "developer": developer,
                "category": category,
                "version_code": version_code,
                "versionName": version_name,
                "icon_url": icon_url,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        package = d.pop("package")

        display_name = d.pop("display_name")

        def _parse_developer(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        developer = _parse_developer(d.pop("developer"))

        def _parse_category(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        category = _parse_category(d.pop("category"))

        version_code = d.pop("version_code")

        def _parse_version_name(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        version_name = _parse_version_name(d.pop("versionName"))

        def _parse_icon_url(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        icon_url = _parse_icon_url(d.pop("icon_url"))

        catalog_app = cls(
            package=package,
            display_name=display_name,
            developer=developer,
            category=category,
            version_code=version_code,
            version_name=version_name,
            icon_url=icon_url,
        )

        catalog_app.additional_properties = d
        return catalog_app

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
