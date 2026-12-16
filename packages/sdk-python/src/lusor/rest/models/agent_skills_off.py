from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="AgentSkillsOff")


@_attrs_define
class AgentSkillsOff:
    """
    Attributes:
        skills_off (list[UUID]): The ids of the agent's skills that are off.
    """

    skills_off: list[UUID]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        skills_off = []
        for skills_off_item_data in self.skills_off:
            skills_off_item = str(skills_off_item_data)
            skills_off.append(skills_off_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "skillsOff": skills_off,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        skills_off = []
        _skills_off = d.pop("skillsOff")
        for skills_off_item_data in _skills_off:
            skills_off_item = UUID(skills_off_item_data)

            skills_off.append(skills_off_item)

        agent_skills_off = cls(
            skills_off=skills_off,
        )

        agent_skills_off.additional_properties = d
        return agent_skills_off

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
