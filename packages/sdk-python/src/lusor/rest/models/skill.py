from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="Skill")


@_attrs_define
class Skill:
    """
    Attributes:
        id (str):
        user_id (str):
        title (str):
        content (str): Markdown skill document.
        tags (list[str]):
        folder (None | str): Optional folder grouping label shown in the skills panel tree.
        client_revision (int): Persisted autosave revision. Autosave clients should seed their next `clientRevision`
            above this value (see PATCH).
        is_public (bool):
        enabled (bool): Whether this skill is enabled globally. When `false`, the skill is disabled for all agents and
            stateless runs while keeping per-agent `skillsOff` entries intact.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
        org_id (None | str | Unset):
        app_package (None | str | Unset):
    """

    id: str
    user_id: str
    title: str
    content: str
    tags: list[str]
    folder: None | str
    client_revision: int
    is_public: bool
    enabled: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime
    org_id: None | str | Unset = UNSET
    app_package: None | str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        user_id = self.user_id

        title = self.title

        content = self.content

        tags = self.tags

        folder: None | str
        folder = self.folder

        client_revision = self.client_revision

        is_public = self.is_public

        enabled = self.enabled

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        org_id: None | str | Unset
        if isinstance(self.org_id, Unset):
            org_id = UNSET
        else:
            org_id = self.org_id

        app_package: None | str | Unset
        if isinstance(self.app_package, Unset):
            app_package = UNSET
        else:
            app_package = self.app_package

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "userId": user_id,
                "title": title,
                "content": content,
                "tags": tags,
                "folder": folder,
                "clientRevision": client_revision,
                "isPublic": is_public,
                "enabled": enabled,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )
        if org_id is not UNSET:
            field_dict["orgId"] = org_id
        if app_package is not UNSET:
            field_dict["appPackage"] = app_package

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = d.pop("id")

        user_id = d.pop("userId")

        title = d.pop("title")

        content = d.pop("content")

        tags = cast(list[str], d.pop("tags"))

        def _parse_folder(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        folder = _parse_folder(d.pop("folder"))

        client_revision = d.pop("clientRevision")

        is_public = d.pop("isPublic")

        enabled = d.pop("enabled")

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        def _parse_org_id(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        org_id = _parse_org_id(d.pop("orgId", UNSET))

        def _parse_app_package(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        app_package = _parse_app_package(d.pop("appPackage", UNSET))

        skill = cls(
            id=id,
            user_id=user_id,
            title=title,
            content=content,
            tags=tags,
            folder=folder,
            client_revision=client_revision,
            is_public=is_public,
            enabled=enabled,
            created_at=created_at,
            updated_at=updated_at,
            org_id=org_id,
            app_package=app_package,
        )

        skill.additional_properties = d
        return skill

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
