from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="RoutineUpdateInput")


@_attrs_define
class RoutineUpdateInput:
    """At least one field.

    Attributes:
        name (str | Unset):
        prompt (str | Unset):
        cadence_minutes (int | Unset):
        scheduled_at (datetime.datetime | Unset): The next run.
        enabled (bool | Unset): False pauses the routine; true resumes it.
    """

    name: str | Unset = UNSET
    prompt: str | Unset = UNSET
    cadence_minutes: int | Unset = UNSET
    scheduled_at: datetime.datetime | Unset = UNSET
    enabled: bool | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        name = self.name

        prompt = self.prompt

        cadence_minutes = self.cadence_minutes

        scheduled_at: str | Unset = UNSET
        if not isinstance(self.scheduled_at, Unset):
            scheduled_at = self.scheduled_at.isoformat()

        enabled = self.enabled

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update({})
        if name is not UNSET:
            field_dict["name"] = name
        if prompt is not UNSET:
            field_dict["prompt"] = prompt
        if cadence_minutes is not UNSET:
            field_dict["cadenceMinutes"] = cadence_minutes
        if scheduled_at is not UNSET:
            field_dict["scheduledAt"] = scheduled_at
        if enabled is not UNSET:
            field_dict["enabled"] = enabled

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        name = d.pop("name", UNSET)

        prompt = d.pop("prompt", UNSET)

        cadence_minutes = d.pop("cadenceMinutes", UNSET)

        _scheduled_at = d.pop("scheduledAt", UNSET)
        scheduled_at: datetime.datetime | Unset
        if isinstance(_scheduled_at, Unset):
            scheduled_at = UNSET
        else:
            scheduled_at = datetime.datetime.fromisoformat(_scheduled_at)

        enabled = d.pop("enabled", UNSET)

        routine_update_input = cls(
            name=name,
            prompt=prompt,
            cadence_minutes=cadence_minutes,
            scheduled_at=scheduled_at,
            enabled=enabled,
        )

        routine_update_input.additional_properties = d
        return routine_update_input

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
