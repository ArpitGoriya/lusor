from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="CancelAgentTurnResponse200Data")


@_attrs_define
class CancelAgentTurnResponse200Data:
    """
    Attributes:
        session_id (str):
        status (str): The turn's status after the call.
        cancelled (bool): `false` when the turn had already finished.
        invocation_id (None | str):
        invocation_cancelled (bool):
    """

    session_id: str
    status: str
    cancelled: bool
    invocation_id: None | str
    invocation_cancelled: bool
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        session_id = self.session_id

        status = self.status

        cancelled = self.cancelled

        invocation_id: None | str
        invocation_id = self.invocation_id

        invocation_cancelled = self.invocation_cancelled

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "sessionId": session_id,
                "status": status,
                "cancelled": cancelled,
                "invocationId": invocation_id,
                "invocationCancelled": invocation_cancelled,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        session_id = d.pop("sessionId")

        status = d.pop("status")

        cancelled = d.pop("cancelled")

        def _parse_invocation_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        invocation_id = _parse_invocation_id(d.pop("invocationId"))

        invocation_cancelled = d.pop("invocationCancelled")

        cancel_agent_turn_response_200_data = cls(
            session_id=session_id,
            status=status,
            cancelled=cancelled,
            invocation_id=invocation_id,
            invocation_cancelled=invocation_cancelled,
        )

        cancel_agent_turn_response_200_data.additional_properties = d
        return cancel_agent_turn_response_200_data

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
