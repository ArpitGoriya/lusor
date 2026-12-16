from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.workspace_secret_fields import WorkspaceSecretFields


T = TypeVar("T", bound="WorkspaceSecret")


@_attrs_define
class WorkspaceSecret:
    """
    Attributes:
        id (str):
        slug (str): The name used before the dot in `secrets`, for example `gmail`.
        label (str):
        kind (str):
        fields (WorkspaceSecretFields): The item's fields by name: `gmail.password` is the field
            `password` of the item `gmail`. `secret: true` fields never
            carry a value.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
        allowed_packages (list[str] | None | Unset): Apps this secret may be typed into. Null or empty means any app.
    """

    id: str
    slug: str
    label: str
    kind: str
    fields: WorkspaceSecretFields
    created_at: datetime.datetime
    updated_at: datetime.datetime
    allowed_packages: list[str] | None | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        slug = self.slug

        label = self.label

        kind = self.kind

        fields = self.fields.to_dict()

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        allowed_packages: list[str] | None | Unset
        if isinstance(self.allowed_packages, Unset):
            allowed_packages = UNSET
        elif isinstance(self.allowed_packages, list):
            allowed_packages = self.allowed_packages

        else:
            allowed_packages = self.allowed_packages

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "slug": slug,
                "label": label,
                "kind": kind,
                "fields": fields,
                "created_at": created_at,
                "updated_at": updated_at,
            }
        )
        if allowed_packages is not UNSET:
            field_dict["allowed_packages"] = allowed_packages

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.workspace_secret_fields import WorkspaceSecretFields  # noqa: PLC0415

        d = dict(src_dict)
        id = d.pop("id")

        slug = d.pop("slug")

        label = d.pop("label")

        kind = d.pop("kind")

        fields = WorkspaceSecretFields.from_dict(d.pop("fields"))

        created_at = datetime.datetime.fromisoformat(d.pop("created_at"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updated_at"))

        def _parse_allowed_packages(data: object) -> list[str] | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, list):
                    raise TypeError()
                allowed_packages_type_0 = cast(list[str], data)

                return allowed_packages_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(list[str] | None | Unset, data)

        allowed_packages = _parse_allowed_packages(d.pop("allowed_packages", UNSET))

        workspace_secret = cls(
            id=id,
            slug=slug,
            label=label,
            kind=kind,
            fields=fields,
            created_at=created_at,
            updated_at=updated_at,
            allowed_packages=allowed_packages,
        )

        workspace_secret.additional_properties = d
        return workspace_secret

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
