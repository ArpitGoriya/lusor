from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.workspace_secret_fields_additional_property import WorkspaceSecretFieldsAdditionalProperty


T = TypeVar("T", bound="WorkspaceSecretFields")


@_attrs_define
class WorkspaceSecretFields:
    """The item's fields by name: `gmail.password` is the field
    `password` of the item `gmail`. `secret: true` fields never
    carry a value.

    """

    additional_properties: dict[str, WorkspaceSecretFieldsAdditionalProperty] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:

        field_dict: dict[str, Any] = {}
        for prop_name, prop in self.additional_properties.items():
            field_dict[prop_name] = prop.to_dict()

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.workspace_secret_fields_additional_property import WorkspaceSecretFieldsAdditionalProperty  # noqa: PLC0415

        d = dict(src_dict)
        workspace_secret_fields = cls()

        additional_properties = {}
        for prop_name, prop_dict in d.items():
            additional_property = WorkspaceSecretFieldsAdditionalProperty.from_dict(prop_dict)

            additional_properties[prop_name] = additional_property

        workspace_secret_fields.additional_properties = additional_properties
        return workspace_secret_fields

    @property
    def additional_keys(self) -> list[str]:
        return list(self.additional_properties.keys())

    def __getitem__(self, key: str) -> WorkspaceSecretFieldsAdditionalProperty:
        return self.additional_properties[key]

    def __setitem__(self, key: str, value: WorkspaceSecretFieldsAdditionalProperty) -> None:
        self.additional_properties[key] = value

    def __delitem__(self, key: str) -> None:
        del self.additional_properties[key]

    def __contains__(self, key: str) -> bool:
        return key in self.additional_properties
