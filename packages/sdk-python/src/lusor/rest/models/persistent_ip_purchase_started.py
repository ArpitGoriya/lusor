from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.persistent_ip_purchase_started_status import PersistentIpPurchaseStartedStatus

T = TypeVar("T", bound="PersistentIpPurchaseStarted")


@_attrs_define
class PersistentIpPurchaseStarted:
    """
    Attributes:
        operation_id (UUID): The `previewId`; poll `GET /internet/persistent-ips/operations/{operationId}`.
        status (PersistentIpPurchaseStartedStatus):
    """

    operation_id: UUID
    status: PersistentIpPurchaseStartedStatus
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        operation_id = str(self.operation_id)

        status = self.status.value

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "operationId": operation_id,
                "status": status,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        operation_id = UUID(d.pop("operationId"))

        status = PersistentIpPurchaseStartedStatus(d.pop("status"))

        persistent_ip_purchase_started = cls(
            operation_id=operation_id,
            status=status,
        )

        persistent_ip_purchase_started.additional_properties = d
        return persistent_ip_purchase_started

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
