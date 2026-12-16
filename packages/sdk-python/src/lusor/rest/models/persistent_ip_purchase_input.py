from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="PersistentIpPurchaseInput")


@_attrs_define
class PersistentIpPurchaseInput:
    """
    Attributes:
        preview_id (UUID):
        country (str): The quoted country.
    """

    preview_id: UUID
    country: str

    def to_dict(self) -> dict[str, Any]:
        preview_id = str(self.preview_id)

        country = self.country

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "previewId": preview_id,
                "country": country,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        preview_id = UUID(d.pop("previewId"))

        country = d.pop("country")

        persistent_ip_purchase_input = cls(
            preview_id=preview_id,
            country=country,
        )

        return persistent_ip_purchase_input
