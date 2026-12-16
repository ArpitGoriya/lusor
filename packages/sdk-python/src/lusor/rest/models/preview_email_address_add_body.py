from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="PreviewEmailAddressAddBody")


@_attrs_define
class PreviewEmailAddressAddBody:
    """
    Attributes:
        username (str | Unset): The address's name before the `@`, case-insensitive (stored
            lowercase). 3–30 characters of `a-z`, `0-9`, `.`, `_`, `-`, starting
            and ending with a letter or digit, never two of `.`, `_`, `-` in a row.
            Unique across all workspaces, deleted addresses included. Reserved
            names (e.g. `admin`, `postmaster`, `support`, `noreply`) are refused.
            Omit it for a generated name.
             Example: alice.smith.
    """

    username: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        username = self.username

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if username is not UNSET:
            field_dict["username"] = username

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        username = d.pop("username", UNSET)

        preview_email_address_add_body = cls(
            username=username,
        )

        return preview_email_address_add_body
