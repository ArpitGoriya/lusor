from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.run_source import RunSource


T = TypeVar("T", bound="AgentTurn")


@_attrs_define
class AgentTurn:
    """
    Attributes:
        id (str): Turn id. For older turns this is the session id.
        session_id (str):
        prompt (str):
        status (str):
        device_id (None | str):
        summary (None | str):
        recording (bool):
        queued (bool):
        created_at (datetime.datetime):
        started_at (datetime.datetime | None):
        completed_at (datetime.datetime | None):
        agent_id (None | Unset | UUID): Set on the outside-app and phone-Activity reads; null for a run started without
            an agent.
        source (RunSource | Unset): What started this run. `kind` is null for a run from before sources were recorded;
            `label` is the connected app's or API key's name.
    """

    id: str
    session_id: str
    prompt: str
    status: str
    device_id: None | str
    summary: None | str
    recording: bool
    queued: bool
    created_at: datetime.datetime
    started_at: datetime.datetime | None
    completed_at: datetime.datetime | None
    agent_id: None | Unset | UUID = UNSET
    source: RunSource | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        session_id = self.session_id

        prompt = self.prompt

        status = self.status

        device_id: None | str
        device_id = self.device_id

        summary: None | str
        summary = self.summary

        recording = self.recording

        queued = self.queued

        created_at = self.created_at.isoformat()

        started_at: None | str
        if isinstance(self.started_at, datetime.datetime):
            started_at = self.started_at.isoformat()
        else:
            started_at = self.started_at

        completed_at: None | str
        if isinstance(self.completed_at, datetime.datetime):
            completed_at = self.completed_at.isoformat()
        else:
            completed_at = self.completed_at

        agent_id: None | str | Unset
        if isinstance(self.agent_id, Unset):
            agent_id = UNSET
        elif isinstance(self.agent_id, UUID):
            agent_id = str(self.agent_id)
        else:
            agent_id = self.agent_id

        source: dict[str, Any] | Unset = UNSET
        if not isinstance(self.source, Unset):
            source = self.source.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "sessionId": session_id,
                "prompt": prompt,
                "status": status,
                "deviceId": device_id,
                "summary": summary,
                "recording": recording,
                "queued": queued,
                "createdAt": created_at,
                "startedAt": started_at,
                "completedAt": completed_at,
            }
        )
        if agent_id is not UNSET:
            field_dict["agentId"] = agent_id
        if source is not UNSET:
            field_dict["source"] = source

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.run_source import RunSource  # noqa: PLC0415

        d = dict(src_dict)
        id = d.pop("id")

        session_id = d.pop("sessionId")

        prompt = d.pop("prompt")

        status = d.pop("status")

        def _parse_device_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        device_id = _parse_device_id(d.pop("deviceId"))

        def _parse_summary(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        summary = _parse_summary(d.pop("summary"))

        recording = d.pop("recording")

        queued = d.pop("queued")

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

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

        def _parse_completed_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                completed_at_type_0 = datetime.datetime.fromisoformat(data)

                return completed_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        completed_at = _parse_completed_at(d.pop("completedAt"))

        def _parse_agent_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                agent_id_type_0 = UUID(data)

                return agent_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        agent_id = _parse_agent_id(d.pop("agentId", UNSET))

        _source = d.pop("source", UNSET)
        source: RunSource | Unset
        if isinstance(_source, Unset):
            source = UNSET
        else:
            source = RunSource.from_dict(_source)

        agent_turn = cls(
            id=id,
            session_id=session_id,
            prompt=prompt,
            status=status,
            device_id=device_id,
            summary=summary,
            recording=recording,
            queued=queued,
            created_at=created_at,
            started_at=started_at,
            completed_at=completed_at,
            agent_id=agent_id,
            source=source,
        )

        agent_turn.additional_properties = d
        return agent_turn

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
