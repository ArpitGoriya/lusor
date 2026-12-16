from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="ArchiveAgentResponseData")


@_attrs_define
class ArchiveAgentResponseData:
    """
    Attributes:
        id (UUID):
        archived_at (datetime.datetime):
        purge_after (datetime.datetime):
    """

    id: UUID
    archived_at: datetime.datetime
    purge_after: datetime.datetime
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        archived_at = self.archived_at.isoformat()

        purge_after = self.purge_after.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "archivedAt": archived_at,
                "purgeAfter": purge_after,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        archived_at = datetime.datetime.fromisoformat(d.pop("archivedAt"))

        purge_after = datetime.datetime.fromisoformat(d.pop("purgeAfter"))

        archive_agent_response_data = cls(
            id=id,
            archived_at=archived_at,
            purge_after=purge_after,
        )

        archive_agent_response_data.additional_properties = d
        return archive_agent_response_data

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
