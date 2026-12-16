from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="CreateAppInstallBody")


@_attrs_define
class CreateAppInstallBody:
    """
    Attributes:
        package (str): Catalog package name, for example `com.instagram.android`; on a Cloud iPhone, the iOS bundle id,
            for example `net.whatsapp.WhatsApp`.
        app_store_id (int | Unset): Cloud iPhone only. The app's `trackId` from `GET /v1/catalog/ios`; refused with
            `400` when it does not match `package`.
        app_name (str | Unset): Cloud iPhone only. A display name for the install; defaults to the App Store name.
    """

    package: str
    app_store_id: int | Unset = UNSET
    app_name: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        package = self.package

        app_store_id = self.app_store_id

        app_name = self.app_name

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "package": package,
            }
        )
        if app_store_id is not UNSET:
            field_dict["appStoreId"] = app_store_id
        if app_name is not UNSET:
            field_dict["appName"] = app_name

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        package = d.pop("package")

        app_store_id = d.pop("appStoreId", UNSET)

        app_name = d.pop("appName", UNSET)

        create_app_install_body = cls(
            package=package,
            app_store_id=app_store_id,
            app_name=app_name,
        )

        return create_app_install_body
