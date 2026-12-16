from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.continue_session_result_status import ContinueSessionResultStatus
from ..types import UNSET, Unset

T = TypeVar("T", bound="ContinueSessionResult")


@_attrs_define
class ContinueSessionResult:
    """
    Attributes:
        id (str): The session id (unchanged).
        status (ContinueSessionResultStatus):
        device_id (str):
        workspace_id (UUID):
        invocation_id (str | Unset): The follow-up's invocation. Absent when an `Idempotency-Key`
            matched a follow-up that has already run.
        queued (bool | Unset): `true` when the follow-up waits behind the session's current run.
            Cancel it with `DELETE /v1/sessions/{id}/queue/{invocationId}`.
        queued_event_id (str | Unset): Id of the `followup_queued` event, when `queued` is true.
    """

    id: str
    status: ContinueSessionResultStatus
    device_id: str
    workspace_id: UUID
    invocation_id: str | Unset = UNSET
    queued: bool | Unset = UNSET
    queued_event_id: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        status = self.status.value

        device_id = self.device_id

        workspace_id = str(self.workspace_id)

        invocation_id = self.invocation_id

        queued = self.queued

        queued_event_id = self.queued_event_id

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "status": status,
                "deviceId": device_id,
                "workspaceId": workspace_id,
            }
        )
        if invocation_id is not UNSET:
            field_dict["invocationId"] = invocation_id
        if queued is not UNSET:
            field_dict["queued"] = queued
        if queued_event_id is not UNSET:
            field_dict["queuedEventId"] = queued_event_id

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = d.pop("id")

        status = ContinueSessionResultStatus(d.pop("status"))

        device_id = d.pop("deviceId")

        workspace_id = UUID(d.pop("workspaceId"))

        invocation_id = d.pop("invocationId", UNSET)

        queued = d.pop("queued", UNSET)

        queued_event_id = d.pop("queuedEventId", UNSET)

        continue_session_result = cls(
            id=id,
            status=status,
            device_id=device_id,
            workspace_id=workspace_id,
            invocation_id=invocation_id,
            queued=queued,
            queued_event_id=queued_event_id,
        )

        continue_session_result.additional_properties = d
        return continue_session_result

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
