from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="Routine")


@_attrs_define
class Routine:
    """
    Attributes:
        id (UUID):
        agent_id (UUID):
        created_by (str): The user the routine runs as.
        name (str): The routine's display name, 1 to 80 characters.
        prompt (str):
        cadence_minutes (int):
        scheduled_at (datetime.datetime): The next run.
        last_run_at (datetime.datetime | None):
        last_session_id (None | str):
        last_error (None | str):
        enabled (bool):
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    agent_id: UUID
    created_by: str
    name: str
    prompt: str
    cadence_minutes: int
    scheduled_at: datetime.datetime
    last_run_at: datetime.datetime | None
    last_session_id: None | str
    last_error: None | str
    enabled: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        agent_id = str(self.agent_id)

        created_by = self.created_by

        name = self.name

        prompt = self.prompt

        cadence_minutes = self.cadence_minutes

        scheduled_at = self.scheduled_at.isoformat()

        last_run_at: None | str
        if isinstance(self.last_run_at, datetime.datetime):
            last_run_at = self.last_run_at.isoformat()
        else:
            last_run_at = self.last_run_at

        last_session_id: None | str
        last_session_id = self.last_session_id

        last_error: None | str
        last_error = self.last_error

        enabled = self.enabled

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "agentId": agent_id,
                "createdBy": created_by,
                "name": name,
                "prompt": prompt,
                "cadenceMinutes": cadence_minutes,
                "scheduledAt": scheduled_at,
                "lastRunAt": last_run_at,
                "lastSessionId": last_session_id,
                "lastError": last_error,
                "enabled": enabled,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        agent_id = UUID(d.pop("agentId"))

        created_by = d.pop("createdBy")

        name = d.pop("name")

        prompt = d.pop("prompt")

        cadence_minutes = d.pop("cadenceMinutes")

        scheduled_at = datetime.datetime.fromisoformat(d.pop("scheduledAt"))

        def _parse_last_run_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                last_run_at_type_0 = datetime.datetime.fromisoformat(data)

                return last_run_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        last_run_at = _parse_last_run_at(d.pop("lastRunAt"))

        def _parse_last_session_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        last_session_id = _parse_last_session_id(d.pop("lastSessionId"))

        def _parse_last_error(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        last_error = _parse_last_error(d.pop("lastError"))

        enabled = d.pop("enabled")

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        routine = cls(
            id=id,
            agent_id=agent_id,
            created_by=created_by,
            name=name,
            prompt=prompt,
            cadence_minutes=cadence_minutes,
            scheduled_at=scheduled_at,
            last_run_at=last_run_at,
            last_session_id=last_session_id,
            last_error=last_error,
            enabled=enabled,
            created_at=created_at,
            updated_at=updated_at,
        )

        routine.additional_properties = d
        return routine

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
