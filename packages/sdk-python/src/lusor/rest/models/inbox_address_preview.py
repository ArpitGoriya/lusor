from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.inbox_address_preview_currency import InboxAddressPreviewCurrency
from ..types import UNSET, Unset

T = TypeVar("T", bound="InboxAddressPreview")


@_attrs_define
class InboxAddressPreview:
    """
    Attributes:
        preview_id (UUID):
        quantity (int): Paid Inbox addresses on the plan after the change.
        currency (InboxAddressPreviewCurrency):
        due_today (int): US cents charged when the change is confirmed (0 for a removal or an included address).
        credit_today (int): US cents credited to the account balance when a removal is confirmed.
        total_at_renewal (int): US cents of the next full invoice after the change.
        expires_at (int): Unix seconds after which the quote cannot be confirmed.
        subtotal (int): US cents
        tax (int): US cents of tax on that invoice.
        discount_today (int | Unset): US cents of discounts on the invoice billed now. Absent on older previews.
        discount_at_renewal (int | Unset): US cents of discounts on the renewal invoice. Absent on older previews.
        subtotal_at_renewal (int | Unset): US cents
        tax_at_renewal (int | Unset): US cents of tax on the renewal invoice. Absent on older previews.
        free (bool | Unset): An included address (one per paid Lusor Phone), or the removal of one; nothing is billed.
    """

    preview_id: UUID
    quantity: int
    currency: InboxAddressPreviewCurrency
    due_today: int
    credit_today: int
    total_at_renewal: int
    expires_at: int
    subtotal: int
    tax: int
    discount_today: int | Unset = UNSET
    discount_at_renewal: int | Unset = UNSET
    subtotal_at_renewal: int | Unset = UNSET
    tax_at_renewal: int | Unset = UNSET
    free: bool | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        preview_id = str(self.preview_id)

        quantity = self.quantity

        currency = self.currency.value

        due_today = self.due_today

        credit_today = self.credit_today

        total_at_renewal = self.total_at_renewal

        expires_at = self.expires_at

        subtotal = self.subtotal

        tax = self.tax

        discount_today = self.discount_today

        discount_at_renewal = self.discount_at_renewal

        subtotal_at_renewal = self.subtotal_at_renewal

        tax_at_renewal = self.tax_at_renewal

        free = self.free

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "previewId": preview_id,
                "quantity": quantity,
                "currency": currency,
                "dueToday": due_today,
                "creditToday": credit_today,
                "totalAtRenewal": total_at_renewal,
                "expiresAt": expires_at,
                "subtotal": subtotal,
                "tax": tax,
            }
        )
        if discount_today is not UNSET:
            field_dict["discountToday"] = discount_today
        if discount_at_renewal is not UNSET:
            field_dict["discountAtRenewal"] = discount_at_renewal
        if subtotal_at_renewal is not UNSET:
            field_dict["subtotalAtRenewal"] = subtotal_at_renewal
        if tax_at_renewal is not UNSET:
            field_dict["taxAtRenewal"] = tax_at_renewal
        if free is not UNSET:
            field_dict["free"] = free

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        preview_id = UUID(d.pop("previewId"))

        quantity = d.pop("quantity")

        currency = InboxAddressPreviewCurrency(d.pop("currency"))

        due_today = d.pop("dueToday")

        credit_today = d.pop("creditToday")

        total_at_renewal = d.pop("totalAtRenewal")

        expires_at = d.pop("expiresAt")

        subtotal = d.pop("subtotal")

        tax = d.pop("tax")

        discount_today = d.pop("discountToday", UNSET)

        discount_at_renewal = d.pop("discountAtRenewal", UNSET)

        subtotal_at_renewal = d.pop("subtotalAtRenewal", UNSET)

        tax_at_renewal = d.pop("taxAtRenewal", UNSET)

        free = d.pop("free", UNSET)

        inbox_address_preview = cls(
            preview_id=preview_id,
            quantity=quantity,
            currency=currency,
            due_today=due_today,
            credit_today=credit_today,
            total_at_renewal=total_at_renewal,
            expires_at=expires_at,
            subtotal=subtotal,
            tax=tax,
            discount_today=discount_today,
            discount_at_renewal=discount_at_renewal,
            subtotal_at_renewal=subtotal_at_renewal,
            tax_at_renewal=tax_at_renewal,
            free=free,
        )

        inbox_address_preview.additional_properties = d
        return inbox_address_preview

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
