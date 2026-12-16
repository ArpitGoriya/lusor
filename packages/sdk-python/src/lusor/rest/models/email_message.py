from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="EmailMessage")


@_attrs_define
class EmailMessage:
    """
    Attributes:
        id (UUID):
        address_id (UUID): Recipient Agent Mail address the message was delivered to.
        sender_name (None | str): Stored display name, or null when the message carried none. Not a verified identity.
        sender_address (None | str): Stored sender mailbox, or null when the message carried none. Not a verified
            identity.
        received_at (datetime.datetime): Stored receipt timestamp with original database precision.
        subject (None | str): Stored subject line, or null when absent. Never rendered as markup.
        body (str): Raw stored plain-text body. Render as text, never HTML; no remote assets are fetched.
    """

    id: UUID
    address_id: UUID
    sender_name: None | str
    sender_address: None | str
    received_at: datetime.datetime
    subject: None | str
    body: str

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        address_id = str(self.address_id)

        sender_name: None | str
        sender_name = self.sender_name

        sender_address: None | str
        sender_address = self.sender_address

        received_at = self.received_at.isoformat()

        subject: None | str
        subject = self.subject

        body = self.body

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "addressId": address_id,
                "senderName": sender_name,
                "senderAddress": sender_address,
                "receivedAt": received_at,
                "subject": subject,
                "body": body,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        address_id = UUID(d.pop("addressId"))

        def _parse_sender_name(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        sender_name = _parse_sender_name(d.pop("senderName"))

        def _parse_sender_address(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        sender_address = _parse_sender_address(d.pop("senderAddress"))

        received_at = datetime.datetime.fromisoformat(d.pop("receivedAt"))

        def _parse_subject(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        subject = _parse_subject(d.pop("subject"))

        body = d.pop("body")

        email_message = cls(
            id=id,
            address_id=address_id,
            sender_name=sender_name,
            sender_address=sender_address,
            received_at=received_at,
            subject=subject,
            body=body,
        )

        return email_message
