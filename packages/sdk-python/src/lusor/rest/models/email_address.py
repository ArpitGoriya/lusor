from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="EmailAddress")


@_attrs_define
class EmailAddress:
    """
    Attributes:
        id (UUID):
        address (str): Canonical lowercase agent mailbox address, unique across workspaces.
        included (bool | None): True when the address is included free with the tenant's paid phones,
            false when it is a paid Inbox address, null when billing could not
            be read (the list is still returned).
    """

    id: UUID
    address: str
    included: bool | None

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        address = self.address

        included: bool | None
        included = self.included

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "address": address,
                "included": included,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        address = d.pop("address")

        def _parse_included(data: object) -> bool | None:
            if data is None:
                return data
            return cast(bool | None, data)

        included = _parse_included(d.pop("included"))

        email_address = cls(
            id=id,
            address=address,
            included=included,
        )

        return email_address
