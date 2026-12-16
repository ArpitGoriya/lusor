from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.run_source import RunSource


T = TypeVar("T", bound="DeviceOccupancyActiveType0")


@_attrs_define
class DeviceOccupancyActiveType0:
    """The run holding the phone; null when it is idle.

    Attributes:
        agent_id (None | UUID):
        agent_name (None | str):
        agent_color (None | str):
        session_id (str):
        started_at (datetime.datetime | None):
        source (RunSource): What started this run. `kind` is null for a run from before sources were recorded; `label`
            is the connected app's or API key's name.
    """

    agent_id: None | UUID
    agent_name: None | str
    agent_color: None | str
    session_id: str
    started_at: datetime.datetime | None
    source: RunSource
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        agent_id: None | str
        if isinstance(self.agent_id, UUID):
            agent_id = str(self.agent_id)
        else:
            agent_id = self.agent_id

        agent_name: None | str
        agent_name = self.agent_name

        agent_color: None | str
        agent_color = self.agent_color

        session_id = self.session_id

        started_at: None | str
        if isinstance(self.started_at, datetime.datetime):
            started_at = self.started_at.isoformat()
        else:
            started_at = self.started_at

        source = self.source.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "agentId": agent_id,
                "agentName": agent_name,
                "agentColor": agent_color,
                "sessionId": session_id,
                "startedAt": started_at,
                "source": source,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.run_source import RunSource  # noqa: PLC0415

        d = dict(src_dict)

        def _parse_agent_id(data: object) -> None | UUID:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                agent_id_type_0 = UUID(data)

                return agent_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | UUID, data)

        agent_id = _parse_agent_id(d.pop("agentId"))

        def _parse_agent_name(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        agent_name = _parse_agent_name(d.pop("agentName"))

        def _parse_agent_color(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        agent_color = _parse_agent_color(d.pop("agentColor"))

        session_id = d.pop("sessionId")

        def _parse_started_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                started_at_type_0 = datetime.datetime.fromisoformat(data)

                return started_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        started_at = _parse_started_at(d.pop("startedAt"))

        source = RunSource.from_dict(d.pop("source"))

        device_occupancy_active_type_0 = cls(
            agent_id=agent_id,
            agent_name=agent_name,
            agent_color=agent_color,
            session_id=session_id,
            started_at=started_at,
            source=source,
        )

        device_occupancy_active_type_0.additional_properties = d
        return device_occupancy_active_type_0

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
