from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.answer_hitl_result_data_continuation_status import AnswerHitlResultDataContinuationStatus

T = TypeVar("T", bound="AnswerHitlResultDataContinuation")


@_attrs_define
class AnswerHitlResultDataContinuation:
    """
    Attributes:
        status (AnswerHitlResultDataContinuationStatus):
        invocation_id (None | str):
        queued (bool): `true` when the resumed run waits behind a run still on the phone.
    """

    status: AnswerHitlResultDataContinuationStatus
    invocation_id: None | str
    queued: bool
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        status = self.status.value

        invocation_id: None | str
        invocation_id = self.invocation_id

        queued = self.queued

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "status": status,
                "invocationId": invocation_id,
                "queued": queued,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        status = AnswerHitlResultDataContinuationStatus(d.pop("status"))

        def _parse_invocation_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        invocation_id = _parse_invocation_id(d.pop("invocationId"))

        queued = d.pop("queued")

        answer_hitl_result_data_continuation = cls(
            status=status,
            invocation_id=invocation_id,
            queued=queued,
        )

        answer_hitl_result_data_continuation.additional_properties = d
        return answer_hitl_result_data_continuation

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
