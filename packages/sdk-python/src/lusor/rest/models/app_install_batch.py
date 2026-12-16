from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.app_install_batch_status import AppInstallBatchStatus

if TYPE_CHECKING:
    from ..models.app_install_batch_items_item import AppInstallBatchItemsItem


T = TypeVar("T", bound="AppInstallBatch")


@_attrs_define
class AppInstallBatch:
    """
    Attributes:
        batch_id (UUID):
        status (AppInstallBatchStatus):
        items (list[AppInstallBatchItemsItem]):
    """

    batch_id: UUID
    status: AppInstallBatchStatus
    items: list[AppInstallBatchItemsItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        batch_id = str(self.batch_id)

        status = self.status.value

        items = []
        for items_item_data in self.items:
            items_item = items_item_data.to_dict()
            items.append(items_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "batch_id": batch_id,
                "status": status,
                "items": items,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.app_install_batch_items_item import AppInstallBatchItemsItem  # noqa: PLC0415

        d = dict(src_dict)
        batch_id = UUID(d.pop("batch_id"))

        status = AppInstallBatchStatus(d.pop("status"))

        items = []
        _items = d.pop("items")
        for items_item_data in _items:
            items_item = AppInstallBatchItemsItem.from_dict(items_item_data)

            items.append(items_item)

        app_install_batch = cls(
            batch_id=batch_id,
            status=status,
            items=items,
        )

        app_install_batch.additional_properties = d
        return app_install_batch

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
