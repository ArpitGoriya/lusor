from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.create_skill_input_result_schema_type_0 import CreateSkillInputResultSchemaType0


T = TypeVar("T", bound="CreateSkillInput")


@_attrs_define
class CreateSkillInput:
    """
    Attributes:
        title (str):
        content (str): Markdown skill document. May be empty for a draft.
        tags (list[str] | Unset):
        app_package (None | str | Unset):
        result_schema (CreateSkillInputResultSchemaType0 | None | Unset):
        folder (None | str | Unset): Folder grouping label.
        client_revision (int | Unset):
        enabled (bool | Unset): Whether this skill starts enabled globally. Defaults to `true`. Default: True.
    """

    title: str
    content: str
    tags: list[str] | Unset = UNSET
    app_package: None | str | Unset = UNSET
    result_schema: CreateSkillInputResultSchemaType0 | None | Unset = UNSET
    folder: None | str | Unset = UNSET
    client_revision: int | Unset = UNSET
    enabled: bool | Unset = True
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.create_skill_input_result_schema_type_0 import CreateSkillInputResultSchemaType0  # noqa: PLC0415

        title = self.title

        content = self.content

        tags: list[str] | Unset = UNSET
        if not isinstance(self.tags, Unset):
            tags = self.tags

        app_package: None | str | Unset
        if isinstance(self.app_package, Unset):
            app_package = UNSET
        else:
            app_package = self.app_package

        result_schema: dict[str, Any] | None | Unset
        if isinstance(self.result_schema, Unset):
            result_schema = UNSET
        elif isinstance(self.result_schema, CreateSkillInputResultSchemaType0):
            result_schema = self.result_schema.to_dict()
        else:
            result_schema = self.result_schema

        folder: None | str | Unset
        if isinstance(self.folder, Unset):
            folder = UNSET
        else:
            folder = self.folder

        client_revision = self.client_revision

        enabled = self.enabled

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "title": title,
                "content": content,
            }
        )
        if tags is not UNSET:
            field_dict["tags"] = tags
        if app_package is not UNSET:
            field_dict["appPackage"] = app_package
        if result_schema is not UNSET:
            field_dict["resultSchema"] = result_schema
        if folder is not UNSET:
            field_dict["folder"] = folder
        if client_revision is not UNSET:
            field_dict["clientRevision"] = client_revision
        if enabled is not UNSET:
            field_dict["enabled"] = enabled

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.create_skill_input_result_schema_type_0 import CreateSkillInputResultSchemaType0  # noqa: PLC0415

        d = dict(src_dict)
        title = d.pop("title")

        content = d.pop("content")

        tags = cast(list[str], d.pop("tags", UNSET))

        def _parse_app_package(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        app_package = _parse_app_package(d.pop("appPackage", UNSET))

        def _parse_result_schema(data: object) -> CreateSkillInputResultSchemaType0 | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                result_schema_type_0 = CreateSkillInputResultSchemaType0.from_dict(data)

                return result_schema_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(CreateSkillInputResultSchemaType0 | None | Unset, data)

        result_schema = _parse_result_schema(d.pop("resultSchema", UNSET))

        def _parse_folder(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        folder = _parse_folder(d.pop("folder", UNSET))

        client_revision = d.pop("clientRevision", UNSET)

        enabled = d.pop("enabled", UNSET)

        create_skill_input = cls(
            title=title,
            content=content,
            tags=tags,
            app_package=app_package,
            result_schema=result_schema,
            folder=folder,
            client_revision=client_revision,
            enabled=enabled,
        )

        create_skill_input.additional_properties = d
        return create_skill_input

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
