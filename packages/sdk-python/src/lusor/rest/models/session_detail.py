from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.session_status_v2 import SessionStatusV2
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.run_source import RunSource
    from ..models.session_v2_output_schema_type_0 import SessionV2OutputSchemaType0
    from ..models.session_v2_output_type_0 import SessionV2OutputType0


T = TypeVar("T", bound="SessionDetail")


@_attrs_define
class SessionDetail:
    """One run. Content is kept for the workspace's history window; each
    `*ExpiresAt` field says when the matching field expires.

        Attributes:
            id (str):
            prompt (str):
            status (SessionStatusV2):
            created_at (datetime.datetime):
            device_id (None | str | Unset):
            workspace_id (None | Unset | UUID):
            app (None | str | Unset):
            output_schema (None | SessionV2OutputSchemaType0 | Unset):
            output (list[Any] | None | SessionV2OutputType0 | Unset): Structured output. Populated when `status ==
                completed`. Shape
                is caller-defined via `outputSchema` on session create.
            error (None | str | Unset): Machine-readable failure code when `status == failed`. Known
                code: `secret_required:<name>` - a run created with an API key
                needed a credential or 2FA code (`<name>` is the agent's slug for
                it, for example `gmail_password`) that it was not given. The run
                ends immediately rather than waiting for a human. Save the secret
                in the workspace, then retry the run naming it in `secrets`
                (`<item_slug>.<field>`). Dashboard runs never
                fail this way: they pause in `awaiting_human` and are answered in
                the dashboard. Known code: `credits_exhausted` - the run's model
                cost reached the workspace's credit balance at the time the run
                started, so it stopped; upgrade the plan or buy a credit pack,
                then send the agent a new turn, or continue a session started
                without an agent.
            started_at (datetime.datetime | None | Unset):
            completed_at (datetime.datetime | None | Unset):
            max_duration_secs (int | None | Unset): Effective per-session duration cap in seconds as persisted by the API at
                session creation. Null means a historical row has no persisted cap; consumers must not infer the current default
                from null.
            agent_id (None | Unset | UUID): The agent that ran this turn; null for runs started without an agent.
            name (None | str | Unset): Display name; null means derive it from the prompt.
            prompt_expires_at (datetime.datetime | None | Unset):
            output_expires_at (datetime.datetime | None | Unset):
            name_expires_at (datetime.datetime | None | Unset):
            error_expires_at (datetime.datetime | None | Unset):
            source (RunSource | Unset): What started this run. `kind` is null for a run from before sources were recorded;
                `label` is the connected app's or API key's name.
    """

    id: str
    prompt: str
    status: SessionStatusV2
    created_at: datetime.datetime
    device_id: None | str | Unset = UNSET
    workspace_id: None | Unset | UUID = UNSET
    app: None | str | Unset = UNSET
    output_schema: None | SessionV2OutputSchemaType0 | Unset = UNSET
    output: list[Any] | None | SessionV2OutputType0 | Unset = UNSET
    error: None | str | Unset = UNSET
    started_at: datetime.datetime | None | Unset = UNSET
    completed_at: datetime.datetime | None | Unset = UNSET
    max_duration_secs: int | None | Unset = UNSET
    agent_id: None | Unset | UUID = UNSET
    name: None | str | Unset = UNSET
    prompt_expires_at: datetime.datetime | None | Unset = UNSET
    output_expires_at: datetime.datetime | None | Unset = UNSET
    name_expires_at: datetime.datetime | None | Unset = UNSET
    error_expires_at: datetime.datetime | None | Unset = UNSET
    source: RunSource | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.session_v2_output_schema_type_0 import SessionV2OutputSchemaType0  # noqa: PLC0415
        from ..models.session_v2_output_type_0 import SessionV2OutputType0  # noqa: PLC0415

        id = self.id

        prompt = self.prompt

        status = self.status.value

        created_at = self.created_at.isoformat()

        device_id: None | str | Unset
        if isinstance(self.device_id, Unset):
            device_id = UNSET
        else:
            device_id = self.device_id

        workspace_id: None | str | Unset
        if isinstance(self.workspace_id, Unset):
            workspace_id = UNSET
        elif isinstance(self.workspace_id, UUID):
            workspace_id = str(self.workspace_id)
        else:
            workspace_id = self.workspace_id

        app: None | str | Unset
        if isinstance(self.app, Unset):
            app = UNSET
        else:
            app = self.app

        output_schema: dict[str, Any] | None | Unset
        if isinstance(self.output_schema, Unset):
            output_schema = UNSET
        elif isinstance(self.output_schema, SessionV2OutputSchemaType0):
            output_schema = self.output_schema.to_dict()
        else:
            output_schema = self.output_schema

        output: dict[str, Any] | list[Any] | None | Unset
        if isinstance(self.output, Unset):
            output = UNSET
        elif isinstance(self.output, SessionV2OutputType0):
            output = self.output.to_dict()
        elif isinstance(self.output, list):
            output = self.output

        else:
            output = self.output

        error: None | str | Unset
        if isinstance(self.error, Unset):
            error = UNSET
        else:
            error = self.error

        started_at: None | str | Unset
        if isinstance(self.started_at, Unset):
            started_at = UNSET
        elif isinstance(self.started_at, datetime.datetime):
            started_at = self.started_at.isoformat()
        else:
            started_at = self.started_at

        completed_at: None | str | Unset
        if isinstance(self.completed_at, Unset):
            completed_at = UNSET
        elif isinstance(self.completed_at, datetime.datetime):
            completed_at = self.completed_at.isoformat()
        else:
            completed_at = self.completed_at

        max_duration_secs: int | None | Unset
        if isinstance(self.max_duration_secs, Unset):
            max_duration_secs = UNSET
        else:
            max_duration_secs = self.max_duration_secs

        agent_id: None | str | Unset
        if isinstance(self.agent_id, Unset):
            agent_id = UNSET
        elif isinstance(self.agent_id, UUID):
            agent_id = str(self.agent_id)
        else:
            agent_id = self.agent_id

        name: None | str | Unset
        if isinstance(self.name, Unset):
            name = UNSET
        else:
            name = self.name

        prompt_expires_at: None | str | Unset
        if isinstance(self.prompt_expires_at, Unset):
            prompt_expires_at = UNSET
        elif isinstance(self.prompt_expires_at, datetime.datetime):
            prompt_expires_at = self.prompt_expires_at.isoformat()
        else:
            prompt_expires_at = self.prompt_expires_at

        output_expires_at: None | str | Unset
        if isinstance(self.output_expires_at, Unset):
            output_expires_at = UNSET
        elif isinstance(self.output_expires_at, datetime.datetime):
            output_expires_at = self.output_expires_at.isoformat()
        else:
            output_expires_at = self.output_expires_at

        name_expires_at: None | str | Unset
        if isinstance(self.name_expires_at, Unset):
            name_expires_at = UNSET
        elif isinstance(self.name_expires_at, datetime.datetime):
            name_expires_at = self.name_expires_at.isoformat()
        else:
            name_expires_at = self.name_expires_at

        error_expires_at: None | str | Unset
        if isinstance(self.error_expires_at, Unset):
            error_expires_at = UNSET
        elif isinstance(self.error_expires_at, datetime.datetime):
            error_expires_at = self.error_expires_at.isoformat()
        else:
            error_expires_at = self.error_expires_at

        source: dict[str, Any] | Unset = UNSET
        if not isinstance(self.source, Unset):
            source = self.source.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "prompt": prompt,
                "status": status,
                "createdAt": created_at,
            }
        )
        if device_id is not UNSET:
            field_dict["deviceId"] = device_id
        if workspace_id is not UNSET:
            field_dict["workspaceId"] = workspace_id
        if app is not UNSET:
            field_dict["app"] = app
        if output_schema is not UNSET:
            field_dict["outputSchema"] = output_schema
        if output is not UNSET:
            field_dict["output"] = output
        if error is not UNSET:
            field_dict["error"] = error
        if started_at is not UNSET:
            field_dict["startedAt"] = started_at
        if completed_at is not UNSET:
            field_dict["completedAt"] = completed_at
        if max_duration_secs is not UNSET:
            field_dict["maxDurationSecs"] = max_duration_secs
        if agent_id is not UNSET:
            field_dict["agentId"] = agent_id
        if name is not UNSET:
            field_dict["name"] = name
        if prompt_expires_at is not UNSET:
            field_dict["promptExpiresAt"] = prompt_expires_at
        if output_expires_at is not UNSET:
            field_dict["outputExpiresAt"] = output_expires_at
        if name_expires_at is not UNSET:
            field_dict["nameExpiresAt"] = name_expires_at
        if error_expires_at is not UNSET:
            field_dict["errorExpiresAt"] = error_expires_at
        if source is not UNSET:
            field_dict["source"] = source

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.run_source import RunSource  # noqa: PLC0415
        from ..models.session_v2_output_schema_type_0 import SessionV2OutputSchemaType0  # noqa: PLC0415
        from ..models.session_v2_output_type_0 import SessionV2OutputType0  # noqa: PLC0415

        d = dict(src_dict)
        id = d.pop("id")

        prompt = d.pop("prompt")

        status = SessionStatusV2(d.pop("status"))

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        def _parse_device_id(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        device_id = _parse_device_id(d.pop("deviceId", UNSET))

        def _parse_workspace_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                workspace_id_type_0 = UUID(data)

                return workspace_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        workspace_id = _parse_workspace_id(d.pop("workspaceId", UNSET))

        def _parse_app(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        app = _parse_app(d.pop("app", UNSET))

        def _parse_output_schema(data: object) -> None | SessionV2OutputSchemaType0 | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                output_schema_type_0 = SessionV2OutputSchemaType0.from_dict(data)

                return output_schema_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | SessionV2OutputSchemaType0 | Unset, data)

        output_schema = _parse_output_schema(d.pop("outputSchema", UNSET))

        def _parse_output(data: object) -> list[Any] | None | SessionV2OutputType0 | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                output_type_0 = SessionV2OutputType0.from_dict(data)

                return output_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, list):
                    raise TypeError()
                output_type_1 = cast(list[Any], data)

                return output_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(list[Any] | None | SessionV2OutputType0 | Unset, data)

        output = _parse_output(d.pop("output", UNSET))

        def _parse_error(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        error = _parse_error(d.pop("error", UNSET))

        def _parse_started_at(data: object) -> datetime.datetime | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                started_at_type_0 = datetime.datetime.fromisoformat(data)

                return started_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None | Unset, data)

        started_at = _parse_started_at(d.pop("startedAt", UNSET))

        def _parse_completed_at(data: object) -> datetime.datetime | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                completed_at_type_0 = datetime.datetime.fromisoformat(data)

                return completed_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None | Unset, data)

        completed_at = _parse_completed_at(d.pop("completedAt", UNSET))

        def _parse_max_duration_secs(data: object) -> int | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(int | None | Unset, data)

        max_duration_secs = _parse_max_duration_secs(d.pop("maxDurationSecs", UNSET))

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

        def _parse_name(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        name = _parse_name(d.pop("name", UNSET))

        def _parse_prompt_expires_at(data: object) -> datetime.datetime | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                prompt_expires_at_type_0 = datetime.datetime.fromisoformat(data)

                return prompt_expires_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None | Unset, data)

        prompt_expires_at = _parse_prompt_expires_at(d.pop("promptExpiresAt", UNSET))

        def _parse_output_expires_at(data: object) -> datetime.datetime | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                output_expires_at_type_0 = datetime.datetime.fromisoformat(data)

                return output_expires_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None | Unset, data)

        output_expires_at = _parse_output_expires_at(d.pop("outputExpiresAt", UNSET))

        def _parse_name_expires_at(data: object) -> datetime.datetime | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                name_expires_at_type_0 = datetime.datetime.fromisoformat(data)

                return name_expires_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None | Unset, data)

        name_expires_at = _parse_name_expires_at(d.pop("nameExpiresAt", UNSET))

        def _parse_error_expires_at(data: object) -> datetime.datetime | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                error_expires_at_type_0 = datetime.datetime.fromisoformat(data)

                return error_expires_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None | Unset, data)

        error_expires_at = _parse_error_expires_at(d.pop("errorExpiresAt", UNSET))

        _source = d.pop("source", UNSET)
        source: RunSource | Unset
        if isinstance(_source, Unset):
            source = UNSET
        else:
            source = RunSource.from_dict(_source)

        session_detail = cls(
            id=id,
            prompt=prompt,
            status=status,
            created_at=created_at,
            device_id=device_id,
            workspace_id=workspace_id,
            app=app,
            output_schema=output_schema,
            output=output,
            error=error,
            started_at=started_at,
            completed_at=completed_at,
            max_duration_secs=max_duration_secs,
            agent_id=agent_id,
            name=name,
            prompt_expires_at=prompt_expires_at,
            output_expires_at=output_expires_at,
            name_expires_at=name_expires_at,
            error_expires_at=error_expires_at,
            source=source,
        )

        session_detail.additional_properties = d
        return session_detail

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
