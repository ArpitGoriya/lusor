from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="NumberOrderPlaceInput")


@_attrs_define
class NumberOrderPlaceInput:
    """
    Attributes:
        request_id (UUID): A UUID you generate for this order; a repeat with it answers the same order.
        quote_id (UUID):
    """

    request_id: UUID
    quote_id: UUID

    def to_dict(self) -> dict[str, Any]:
        request_id = str(self.request_id)

        quote_id = str(self.quote_id)

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "requestId": request_id,
                "quoteId": quote_id,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        request_id = UUID(d.pop("requestId"))

        quote_id = UUID(d.pop("quoteId"))

        number_order_place_input = cls(
            request_id=request_id,
            quote_id=quote_id,
        )

        return number_order_place_input
