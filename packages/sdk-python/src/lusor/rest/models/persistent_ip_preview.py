from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.persistent_ip_preview_currency import PersistentIpPreviewCurrency
from ..types import UNSET, Unset

T = TypeVar("T", bound="PersistentIpPreview")


@_attrs_define
class PersistentIpPreview:
    """
    Attributes:
        preview_id (UUID):
        quantity (int): Paid Persistent IPs on the plan after the purchase.
        currency (PersistentIpPreviewCurrency):
        free (bool): True when the IP is included (nothing billed).
        due_today (int): USD cents charged when confirmed.
        total_at_renewal (int): USD cents of the next full invoice.
        expires_at (int): Unix seconds; confirm before then.
        subtotal (int):
        tax (int):
        credit_today (int | Unset):
        discount_today (int | Unset):
        discount_at_renewal (int | Unset):
        subtotal_at_renewal (int | Unset):
        tax_at_renewal (int | Unset):
    """

    preview_id: UUID
    quantity: int
    currency: PersistentIpPreviewCurrency
    free: bool
    due_today: int
    total_at_renewal: int
    expires_at: int
    subtotal: int
    tax: int
    credit_today: int | Unset = UNSET
    discount_today: int | Unset = UNSET
    discount_at_renewal: int | Unset = UNSET
    subtotal_at_renewal: int | Unset = UNSET
    tax_at_renewal: int | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        preview_id = str(self.preview_id)

        quantity = self.quantity

        currency = self.currency.value

        free = self.free

        due_today = self.due_today

        total_at_renewal = self.total_at_renewal

        expires_at = self.expires_at

        subtotal = self.subtotal

        tax = self.tax

        credit_today = self.credit_today

        discount_today = self.discount_today

        discount_at_renewal = self.discount_at_renewal

        subtotal_at_renewal = self.subtotal_at_renewal

        tax_at_renewal = self.tax_at_renewal

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "previewId": preview_id,
                "quantity": quantity,
                "currency": currency,
                "free": free,
                "dueToday": due_today,
                "totalAtRenewal": total_at_renewal,
                "expiresAt": expires_at,
                "subtotal": subtotal,
                "tax": tax,
            }
        )
        if credit_today is not UNSET:
            field_dict["creditToday"] = credit_today
        if discount_today is not UNSET:
            field_dict["discountToday"] = discount_today
        if discount_at_renewal is not UNSET:
            field_dict["discountAtRenewal"] = discount_at_renewal
        if subtotal_at_renewal is not UNSET:
            field_dict["subtotalAtRenewal"] = subtotal_at_renewal
        if tax_at_renewal is not UNSET:
            field_dict["taxAtRenewal"] = tax_at_renewal

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        preview_id = UUID(d.pop("previewId"))

        quantity = d.pop("quantity")

        currency = PersistentIpPreviewCurrency(d.pop("currency"))

        free = d.pop("free")

        due_today = d.pop("dueToday")

        total_at_renewal = d.pop("totalAtRenewal")

        expires_at = d.pop("expiresAt")

        subtotal = d.pop("subtotal")

        tax = d.pop("tax")

        credit_today = d.pop("creditToday", UNSET)

        discount_today = d.pop("discountToday", UNSET)

        discount_at_renewal = d.pop("discountAtRenewal", UNSET)

        subtotal_at_renewal = d.pop("subtotalAtRenewal", UNSET)

        tax_at_renewal = d.pop("taxAtRenewal", UNSET)

        persistent_ip_preview = cls(
            preview_id=preview_id,
            quantity=quantity,
            currency=currency,
            free=free,
            due_today=due_today,
            total_at_renewal=total_at_renewal,
            expires_at=expires_at,
            subtotal=subtotal,
            tax=tax,
            credit_today=credit_today,
            discount_today=discount_today,
            discount_at_renewal=discount_at_renewal,
            subtotal_at_renewal=subtotal_at_renewal,
            tax_at_renewal=tax_at_renewal,
        )

        persistent_ip_preview.additional_properties = d
        return persistent_ip_preview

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
