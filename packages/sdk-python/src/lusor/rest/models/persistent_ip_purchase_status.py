from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.persistent_ip_purchase_status_outcome import PersistentIpPurchaseStatusOutcome
from ..types import UNSET, Unset

T = TypeVar("T", bound="PersistentIpPurchaseStatus")


@_attrs_define
class PersistentIpPurchaseStatus:
    """
    Attributes:
        outcome (PersistentIpPurchaseStatusOutcome):
        proxy_id (str | Unset): Present when `ordered`.
        error (str | Unset): Present when `not_charged`.
        message (str | Unset):
        reversed_ (bool | Unset): Whether the charge was reversed (`refused`, `busy`, `needs_review`).
    """

    outcome: PersistentIpPurchaseStatusOutcome
    proxy_id: str | Unset = UNSET
    error: str | Unset = UNSET
    message: str | Unset = UNSET
    reversed_: bool | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        outcome = self.outcome.value

        proxy_id = self.proxy_id

        error = self.error

        message = self.message

        reversed_ = self.reversed_

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "outcome": outcome,
            }
        )
        if proxy_id is not UNSET:
            field_dict["proxyId"] = proxy_id
        if error is not UNSET:
            field_dict["error"] = error
        if message is not UNSET:
            field_dict["message"] = message
        if reversed_ is not UNSET:
            field_dict["reversed"] = reversed_

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        outcome = PersistentIpPurchaseStatusOutcome(d.pop("outcome"))

        proxy_id = d.pop("proxyId", UNSET)

        error = d.pop("error", UNSET)

        message = d.pop("message", UNSET)

        reversed_ = d.pop("reversed", UNSET)

        persistent_ip_purchase_status = cls(
            outcome=outcome,
            proxy_id=proxy_id,
            error=error,
            message=message,
            reversed_=reversed_,
        )

        persistent_ip_purchase_status.additional_properties = d
        return persistent_ip_purchase_status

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
