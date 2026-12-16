from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.get_plan_response_200_data_plan import GetPlanResponse200DataPlan

T = TypeVar("T", bound="GetPlanResponse200Data")


@_attrs_define
class GetPlanResponse200Data:
    """
    Attributes:
        plan (GetPlanResponse200DataPlan): The plan (see lusor.ai/pricing).
        credits_remaining (int): Credits left to spend.
    """

    plan: GetPlanResponse200DataPlan
    credits_remaining: int
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        plan = self.plan.value

        credits_remaining = self.credits_remaining

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "plan": plan,
                "creditsRemaining": credits_remaining,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        plan = GetPlanResponse200DataPlan(d.pop("plan"))

        credits_remaining = d.pop("creditsRemaining")

        get_plan_response_200_data = cls(
            plan=plan,
            credits_remaining=credits_remaining,
        )

        get_plan_response_200_data.additional_properties = d
        return get_plan_response_200_data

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
