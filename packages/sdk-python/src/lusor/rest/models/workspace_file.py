from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.workspace_file_source import WorkspaceFileSource

T = TypeVar("T", bound="WorkspaceFile")


@_attrs_define
class WorkspaceFile:
    """
    Attributes:
        id (UUID):
        name (str):
        content_type (str):
        size_bytes (int):
        sha256 (str):
        source (WorkspaceFileSource):
        device_id (None | str): The phone the file came from.
        session_id (None | str): The run that saved it.
        created_at (datetime.datetime):
    """

    id: UUID
    name: str
    content_type: str
    size_bytes: int
    sha256: str
    source: WorkspaceFileSource
    device_id: None | str
    session_id: None | str
    created_at: datetime.datetime
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        name = self.name

        content_type = self.content_type

        size_bytes = self.size_bytes

        sha256 = self.sha256

        source = self.source.value

        device_id: None | str
        device_id = self.device_id

        session_id: None | str
        session_id = self.session_id

        created_at = self.created_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "name": name,
                "contentType": content_type,
                "sizeBytes": size_bytes,
                "sha256": sha256,
                "source": source,
                "deviceId": device_id,
                "sessionId": session_id,
                "createdAt": created_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        name = d.pop("name")

        content_type = d.pop("contentType")

        size_bytes = d.pop("sizeBytes")

        sha256 = d.pop("sha256")

        source = WorkspaceFileSource(d.pop("source"))

        def _parse_device_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        device_id = _parse_device_id(d.pop("deviceId"))

        def _parse_session_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        session_id = _parse_session_id(d.pop("sessionId"))

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        workspace_file = cls(
            id=id,
            name=name,
            content_type=content_type,
            size_bytes=size_bytes,
            sha256=sha256,
            source=source,
            device_id=device_id,
            session_id=session_id,
            created_at=created_at,
        )

        workspace_file.additional_properties = d
        return workspace_file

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
