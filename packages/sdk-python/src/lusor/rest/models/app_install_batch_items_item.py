from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.app_install_batch_items_item_status import AppInstallBatchItemsItemStatus

T = TypeVar("T", bound="AppInstallBatchItemsItem")


@_attrs_define
class AppInstallBatchItemsItem:
    """
    Attributes:
        package (str):
        status (AppInstallBatchItemsItemStatus): `queued` or `skipped` before an install exists, then the install's
            status.
        install_id (None | UUID):
        error_class (None | str):
    """

    package: str
    status: AppInstallBatchItemsItemStatus
    install_id: None | UUID
    error_class: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        package = self.package

        status = self.status.value

        install_id: None | str
        if isinstance(self.install_id, UUID):
            install_id = str(self.install_id)
        else:
            install_id = self.install_id

        error_class: None | str
        error_class = self.error_class

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "package": package,
                "status": status,
                "install_id": install_id,
                "error_class": error_class,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        package = d.pop("package")

        status = AppInstallBatchItemsItemStatus(d.pop("status"))

        def _parse_install_id(data: object) -> None | UUID:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                install_id_type_0 = UUID(data)

                return install_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | UUID, data)

        install_id = _parse_install_id(d.pop("install_id"))

        def _parse_error_class(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        error_class = _parse_error_class(d.pop("error_class"))

        app_install_batch_items_item = cls(
            package=package,
            status=status,
            install_id=install_id,
            error_class=error_class,
        )

        app_install_batch_items_item.additional_properties = d
        return app_install_batch_items_item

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
