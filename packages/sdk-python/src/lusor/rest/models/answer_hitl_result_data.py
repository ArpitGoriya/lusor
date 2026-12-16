from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.answer_hitl_result_data_continuation import AnswerHitlResultDataContinuation


T = TypeVar("T", bound="AnswerHitlResultData")


@_attrs_define
class AnswerHitlResultData:
    """
    Attributes:
        resolved (bool): Always `true`.
        idempotent (bool): `true` when this repeats an answer that was already accepted.
        continuation (AnswerHitlResultDataContinuation):
    """

    resolved: bool
    idempotent: bool
    continuation: AnswerHitlResultDataContinuation
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        resolved = self.resolved

        idempotent = self.idempotent

        continuation = self.continuation.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "resolved": resolved,
                "idempotent": idempotent,
                "continuation": continuation,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.answer_hitl_result_data_continuation import AnswerHitlResultDataContinuation  # noqa: PLC0415

        d = dict(src_dict)
        resolved = d.pop("resolved")

        idempotent = d.pop("idempotent")

        continuation = AnswerHitlResultDataContinuation.from_dict(d.pop("continuation"))

        answer_hitl_result_data = cls(
            resolved=resolved,
            idempotent=idempotent,
            continuation=continuation,
        )

        answer_hitl_result_data.additional_properties = d
        return answer_hitl_result_data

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
