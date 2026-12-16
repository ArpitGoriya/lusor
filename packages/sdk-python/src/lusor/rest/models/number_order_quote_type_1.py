from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="NumberOrderQuoteType1")


@_attrs_define
class NumberOrderQuoteType1:
    """
    Attributes:
        line_item_label (str):
        price_label (str):
        due_today_label (None | str):
        renewal_label (str):
        expires_label (None | str):
        expires_at (None | str):
    """

    line_item_label: str
    price_label: str
    due_today_label: None | str
    renewal_label: str
    expires_label: None | str
    expires_at: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        line_item_label = self.line_item_label

        price_label = self.price_label

        due_today_label: None | str
        due_today_label = self.due_today_label

        renewal_label = self.renewal_label

        expires_label: None | str
        expires_label = self.expires_label

        expires_at: None | str
        expires_at = self.expires_at

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "lineItemLabel": line_item_label,
                "priceLabel": price_label,
                "dueTodayLabel": due_today_label,
                "renewalLabel": renewal_label,
                "expiresLabel": expires_label,
                "expiresAt": expires_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        line_item_label = d.pop("lineItemLabel")

        price_label = d.pop("priceLabel")

        def _parse_due_today_label(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        due_today_label = _parse_due_today_label(d.pop("dueTodayLabel"))

        renewal_label = d.pop("renewalLabel")

        def _parse_expires_label(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        expires_label = _parse_expires_label(d.pop("expiresLabel"))

        def _parse_expires_at(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        expires_at = _parse_expires_at(d.pop("expiresAt"))

        number_order_quote_type_1 = cls(
            line_item_label=line_item_label,
            price_label=price_label,
            due_today_label=due_today_label,
            renewal_label=renewal_label,
            expires_label=expires_label,
            expires_at=expires_at,
        )

        number_order_quote_type_1.additional_properties = d
        return number_order_quote_type_1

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
