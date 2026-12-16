from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="EmailAddressAddInput")


@_attrs_define
class EmailAddressAddInput:
    """
    Attributes:
        preview_id (UUID | Unset): The `previewId` of an unexpired quote. Omit it (send `{}`) to add an included address
            with an `Idempotency-Key`.
        username (str | Unset): The address's name before the `@`, case-insensitive (stored
            lowercase). 3–30 characters of `a-z`, `0-9`, `.`, `_`, `-`, starting
            and ending with a letter or digit, never two of `.`, `_`, `-` in a row.
            Unique across all workspaces, deleted addresses included. Reserved
            names (e.g. `admin`, `postmaster`, `support`, `noreply`) are refused.
            Omit it for a generated name.
             Example: alice.smith.
    """

    preview_id: UUID | Unset = UNSET
    username: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        preview_id: str | Unset = UNSET
        if not isinstance(self.preview_id, Unset):
            preview_id = str(self.preview_id)

        username = self.username

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if preview_id is not UNSET:
            field_dict["previewId"] = preview_id
        if username is not UNSET:
            field_dict["username"] = username

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        _preview_id = d.pop("previewId", UNSET)
        preview_id: UUID | Unset
        if isinstance(_preview_id, Unset):
            preview_id = UNSET
        else:
            preview_id = UUID(_preview_id)

        username = d.pop("username", UNSET)

        email_address_add_input = cls(
            preview_id=preview_id,
            username=username,
        )

        return email_address_add_input
