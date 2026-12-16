from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="PendingPayment")


@_attrs_define
class PendingPayment:
    """The open invoice of a change held on payment: on a 409
    `payment_pending` as `details.payment`, and on a confirm answering
    `paymentPending: true` as `payment`. Absent when it can't be read.

        Attributes:
            hosted_invoice_url (str): The page to pay the invoice. A bearer link; don't log or share it.
            amount_due (int): Minor units of `currency`.
            currency (str): ISO 4217, lowercase.
            declined (bool): The last attempt was declined by the card.
            decline_code (None | str): The card's decline code, for example `insufficient_funds`.
            expires_at (int | None): Unix seconds when the unpaid change is dropped.
    """

    hosted_invoice_url: str
    amount_due: int
    currency: str
    declined: bool
    decline_code: None | str
    expires_at: int | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        hosted_invoice_url = self.hosted_invoice_url

        amount_due = self.amount_due

        currency = self.currency

        declined = self.declined

        decline_code: None | str
        decline_code = self.decline_code

        expires_at: int | None
        expires_at = self.expires_at

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "hostedInvoiceUrl": hosted_invoice_url,
                "amountDue": amount_due,
                "currency": currency,
                "declined": declined,
                "declineCode": decline_code,
                "expiresAt": expires_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        hosted_invoice_url = d.pop("hostedInvoiceUrl")

        amount_due = d.pop("amountDue")

        currency = d.pop("currency")

        declined = d.pop("declined")

        def _parse_decline_code(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        decline_code = _parse_decline_code(d.pop("declineCode"))

        def _parse_expires_at(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        expires_at = _parse_expires_at(d.pop("expiresAt"))

        pending_payment = cls(
            hosted_invoice_url=hosted_invoice_url,
            amount_due=amount_due,
            currency=currency,
            declined=declined,
            decline_code=decline_code,
            expires_at=expires_at,
        )

        pending_payment.additional_properties = d
        return pending_payment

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
