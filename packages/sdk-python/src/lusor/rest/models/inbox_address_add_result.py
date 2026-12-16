from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.inbox_address_add_result_address import InboxAddressAddResultAddress


T = TypeVar("T", bound="InboxAddressAddResult")


@_attrs_define
class InboxAddressAddResult:
    """
    Attributes:
        status (str): Billing status after the change.
        quantity (int): Paid Inbox addresses on the plan.
        payment_pending (bool):
        created (bool): False when this request was already applied and its address is returned again.
        address (InboxAddressAddResultAddress):
    """

    status: str
    quantity: int
    payment_pending: bool
    created: bool
    address: InboxAddressAddResultAddress
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        status = self.status

        quantity = self.quantity

        payment_pending = self.payment_pending

        created = self.created

        address = self.address.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "status": status,
                "quantity": quantity,
                "paymentPending": payment_pending,
                "created": created,
                "address": address,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.inbox_address_add_result_address import InboxAddressAddResultAddress  # noqa: PLC0415

        d = dict(src_dict)
        status = d.pop("status")

        quantity = d.pop("quantity")

        payment_pending = d.pop("paymentPending")

        created = d.pop("created")

        address = InboxAddressAddResultAddress.from_dict(d.pop("address"))

        inbox_address_add_result = cls(
            status=status,
            quantity=quantity,
            payment_pending=payment_pending,
            created=created,
            address=address,
        )

        inbox_address_add_result.additional_properties = d
        return inbox_address_add_result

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
