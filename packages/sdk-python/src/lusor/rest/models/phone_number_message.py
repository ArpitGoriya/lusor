from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="PhoneNumberMessage")


@_attrs_define
class PhoneNumberMessage:
    """
    Attributes:
        id (UUID):
        sender (None | str): Stored sender, or null when unknown. Not a verified brand identity.
        body (str): Raw stored SMS text, including codes. Render as plain text, never HTML.
        received_at (datetime.datetime): Stored receipt timestamp with original database precision.
    """

    id: UUID
    sender: None | str
    body: str
    received_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        sender: None | str
        sender = self.sender

        body = self.body

        received_at = self.received_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "sender": sender,
                "body": body,
                "receivedAt": received_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        def _parse_sender(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        sender = _parse_sender(d.pop("sender"))

        body = d.pop("body")

        received_at = datetime.datetime.fromisoformat(d.pop("receivedAt"))

        phone_number_message = cls(
            id=id,
            sender=sender,
            body=body,
            received_at=received_at,
        )

        return phone_number_message
