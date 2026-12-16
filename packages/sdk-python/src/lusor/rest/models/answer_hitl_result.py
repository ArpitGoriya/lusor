from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.answer_hitl_result_data import AnswerHitlResultData


T = TypeVar("T", bound="AnswerHitlResult")


@_attrs_define
class AnswerHitlResult:
    """
    Attributes:
        data (AnswerHitlResultData):
    """

    data: AnswerHitlResultData
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        data = self.data.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "data": data,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.answer_hitl_result_data import AnswerHitlResultData  # noqa: PLC0415

        d = dict(src_dict)
        data = AnswerHitlResultData.from_dict(d.pop("data"))

        answer_hitl_result = cls(
            data=data,
        )

        answer_hitl_result.additional_properties = d
        return answer_hitl_result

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
