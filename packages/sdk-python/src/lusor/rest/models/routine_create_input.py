from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="RoutineCreateInput")


@_attrs_define
class RoutineCreateInput:
    """
    Attributes:
        prompt (str):
        cadence_minutes (int):
        name (str | Unset): The routine's display name. Omitted or blank, it is the first 60 characters of the prompt.
        first_run_at (datetime.datetime | Unset): The first run; default one cadence from now.
    """

    prompt: str
    cadence_minutes: int
    name: str | Unset = UNSET
    first_run_at: datetime.datetime | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        prompt = self.prompt

        cadence_minutes = self.cadence_minutes

        name = self.name

        first_run_at: str | Unset = UNSET
        if not isinstance(self.first_run_at, Unset):
            first_run_at = self.first_run_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "prompt": prompt,
                "cadenceMinutes": cadence_minutes,
            }
        )
        if name is not UNSET:
            field_dict["name"] = name
        if first_run_at is not UNSET:
            field_dict["firstRunAt"] = first_run_at

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        prompt = d.pop("prompt")

        cadence_minutes = d.pop("cadenceMinutes")

        name = d.pop("name", UNSET)

        _first_run_at = d.pop("firstRunAt", UNSET)
        first_run_at: datetime.datetime | Unset
        if isinstance(_first_run_at, Unset):
            first_run_at = UNSET
        else:
            first_run_at = datetime.datetime.fromisoformat(_first_run_at)

        routine_create_input = cls(
            prompt=prompt,
            cadence_minutes=cadence_minutes,
            name=name,
            first_run_at=first_run_at,
        )

        routine_create_input.additional_properties = d
        return routine_create_input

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
