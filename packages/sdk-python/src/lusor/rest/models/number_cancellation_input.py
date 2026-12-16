from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="NumberCancellationInput")


@_attrs_define
class NumberCancellationInput:
    """
    Attributes:
        phone_number_id (UUID):
    """

    phone_number_id: UUID

    def to_dict(self) -> dict[str, Any]:
        phone_number_id = str(self.phone_number_id)

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "phoneNumberId": phone_number_id,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        phone_number_id = UUID(d.pop("phoneNumberId"))

        number_cancellation_input = cls(
            phone_number_id=phone_number_id,
        )

        return number_cancellation_input
