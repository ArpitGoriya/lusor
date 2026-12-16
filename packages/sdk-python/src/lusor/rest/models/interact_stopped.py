from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="InteractStopped")


@_attrs_define
class InteractStopped:
    """
    Attributes:
        success (bool): True once the stop was acknowledged.
        session_duration_ms (int): How long the run this stop ended was on the phone, in
            milliseconds, up to this stop. `0` when the stop is a `noop`, or
            when the run was stopped before it took the phone.
        id (str): The task id.
        status (str): What the stop did: `noop` when nothing was running, otherwise
            the stop the phone acknowledged.
        credits_billed (int | Unset): Credits the task has been charged so far, every turn included. A
            turn this stop ended is charged as its run winds down, so its
            charge can land just after this answer; `getInteractStatus` reads
            the figure again.
    """

    success: bool
    session_duration_ms: int
    id: str
    status: str
    credits_billed: int | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        success = self.success

        session_duration_ms = self.session_duration_ms

        id = self.id

        status = self.status

        credits_billed = self.credits_billed

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "success": success,
                "sessionDurationMs": session_duration_ms,
                "id": id,
                "status": status,
            }
        )
        if credits_billed is not UNSET:
            field_dict["creditsBilled"] = credits_billed

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        success = d.pop("success")

        session_duration_ms = d.pop("sessionDurationMs")

        id = d.pop("id")

        status = d.pop("status")

        credits_billed = d.pop("creditsBilled", UNSET)

        interact_stopped = cls(
            success=success,
            session_duration_ms=session_duration_ms,
            id=id,
            status=status,
            credits_billed=credits_billed,
        )

        interact_stopped.additional_properties = d
        return interact_stopped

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
