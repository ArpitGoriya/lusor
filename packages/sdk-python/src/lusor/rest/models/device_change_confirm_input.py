from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="DeviceChangeConfirmInput")


@_attrs_define
class DeviceChangeConfirmInput:
    """
    Attributes:
        preview_id (UUID): The `previewId` of an unexpired quote.
    """

    preview_id: UUID

    def to_dict(self) -> dict[str, Any]:
        preview_id = str(self.preview_id)

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "previewId": preview_id,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        preview_id = UUID(d.pop("previewId"))

        device_change_confirm_input = cls(
            preview_id=preview_id,
        )

        return device_change_confirm_input
