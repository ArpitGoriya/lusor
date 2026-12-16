from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.model_key_provider import ModelKeyProvider

T = TypeVar("T", bound="ModelKey")


@_attrs_define
class ModelKey:
    """
    Attributes:
        provider (ModelKeyProvider):
        key_suffix (str): The key's last four characters.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    provider: ModelKeyProvider
    key_suffix: str
    created_at: datetime.datetime
    updated_at: datetime.datetime
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        provider = self.provider.value

        key_suffix = self.key_suffix

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "provider": provider,
                "key_suffix": key_suffix,
                "created_at": created_at,
                "updated_at": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        provider = ModelKeyProvider(d.pop("provider"))

        key_suffix = d.pop("key_suffix")

        created_at = datetime.datetime.fromisoformat(d.pop("created_at"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updated_at"))

        model_key = cls(
            provider=provider,
            key_suffix=key_suffix,
            created_at=created_at,
            updated_at=updated_at,
        )

        model_key.additional_properties = d
        return model_key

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
