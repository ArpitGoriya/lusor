from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="CancelQueuedFollowupResult")


@_attrs_define
class CancelQueuedFollowupResult:
    """
    Attributes:
        ok (bool):
        session_id (str):
        invocation_id (str):
        queued_event_id (str):
        already_cancelled (bool | Unset): Present and `true` when the entry had already been cancelled.
    """

    ok: bool
    session_id: str
    invocation_id: str
    queued_event_id: str
    already_cancelled: bool | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        ok = self.ok

        session_id = self.session_id

        invocation_id = self.invocation_id

        queued_event_id = self.queued_event_id

        already_cancelled = self.already_cancelled

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "ok": ok,
                "sessionId": session_id,
                "invocationId": invocation_id,
                "queuedEventId": queued_event_id,
            }
        )
        if already_cancelled is not UNSET:
            field_dict["alreadyCancelled"] = already_cancelled

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        ok = d.pop("ok")

        session_id = d.pop("sessionId")

        invocation_id = d.pop("invocationId")

        queued_event_id = d.pop("queuedEventId")

        already_cancelled = d.pop("alreadyCancelled", UNSET)

        cancel_queued_followup_result = cls(
            ok=ok,
            session_id=session_id,
            invocation_id=invocation_id,
            queued_event_id=queued_event_id,
            already_cancelled=already_cancelled,
        )

        cancel_queued_followup_result.additional_properties = d
        return cancel_queued_followup_result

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
