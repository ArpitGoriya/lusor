from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="DeviceOccupancyQueueItem")


@_attrs_define
class DeviceOccupancyQueueItem:
    """
    Attributes:
        agent_id (UUID):
        agent_name (str):
        agent_color (str):
        session_id (str):
        queued_at (datetime.datetime):
    """

    agent_id: UUID
    agent_name: str
    agent_color: str
    session_id: str
    queued_at: datetime.datetime
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        agent_id = str(self.agent_id)

        agent_name = self.agent_name

        agent_color = self.agent_color

        session_id = self.session_id

        queued_at = self.queued_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "agentId": agent_id,
                "agentName": agent_name,
                "agentColor": agent_color,
                "sessionId": session_id,
                "queuedAt": queued_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        agent_id = UUID(d.pop("agentId"))

        agent_name = d.pop("agentName")

        agent_color = d.pop("agentColor")

        session_id = d.pop("sessionId")

        queued_at = datetime.datetime.fromisoformat(d.pop("queuedAt"))

        device_occupancy_queue_item = cls(
            agent_id=agent_id,
            agent_name=agent_name,
            agent_color=agent_color,
            session_id=session_id,
            queued_at=queued_at,
        )

        device_occupancy_queue_item.additional_properties = d
        return device_occupancy_queue_item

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
