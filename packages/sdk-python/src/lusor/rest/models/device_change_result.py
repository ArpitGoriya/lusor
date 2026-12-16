from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.pending_payment import PendingPayment


T = TypeVar("T", bound="DeviceChangeResult")


@_attrs_define
class DeviceChangeResult:
    """
    Attributes:
        status (str): Billing status after the change (`active` when it applied).
        quantity (int): Lusor Phones on the plan, as paid. Unchanged while `paymentPending`.
        payment_pending (bool): The charge did not go through yet; nothing changed. Pay `payment`, or complete it in
            billing management.
        workspace_id (str):
        payment (PendingPayment | Unset): The open invoice of a change held on payment: on a 409
            `payment_pending` as `details.payment`, and on a confirm answering
            `paymentPending: true` as `payment`. Absent when it can't be read.
    """

    status: str
    quantity: int
    payment_pending: bool
    workspace_id: str
    payment: PendingPayment | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        status = self.status

        quantity = self.quantity

        payment_pending = self.payment_pending

        workspace_id = self.workspace_id

        payment: dict[str, Any] | Unset = UNSET
        if not isinstance(self.payment, Unset):
            payment = self.payment.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "status": status,
                "quantity": quantity,
                "paymentPending": payment_pending,
                "workspaceId": workspace_id,
            }
        )
        if payment is not UNSET:
            field_dict["payment"] = payment

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.pending_payment import PendingPayment  # noqa: PLC0415

        d = dict(src_dict)
        status = d.pop("status")

        quantity = d.pop("quantity")

        payment_pending = d.pop("paymentPending")

        workspace_id = d.pop("workspaceId")

        _payment = d.pop("payment", UNSET)
        payment: PendingPayment | Unset
        if isinstance(_payment, Unset):
            payment = UNSET
        else:
            payment = PendingPayment.from_dict(_payment)

        device_change_result = cls(
            status=status,
            quantity=quantity,
            payment_pending=payment_pending,
            workspace_id=workspace_id,
            payment=payment,
        )

        device_change_result.additional_properties = d
        return device_change_result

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
