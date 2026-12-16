from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.create_session_result_status import CreateSessionResultStatus
from ..types import UNSET, Unset

T = TypeVar("T", bound="CreateSessionResult")


@_attrs_define
class CreateSessionResult:
    """
    Attributes:
        id (str):
        status (CreateSessionResultStatus):
        device_id (str):
        workspace_id (UUID):
        invocation_id (str | Unset):
    """

    id: str
    status: CreateSessionResultStatus
    device_id: str
    workspace_id: UUID
    invocation_id: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        status = self.status.value

        device_id = self.device_id

        workspace_id = str(self.workspace_id)

        invocation_id = self.invocation_id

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

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = d.pop("id")

        status = CreateSessionResultStatus(d.pop("status"))

        device_id = d.pop("deviceId")

        workspace_id = UUID(d.pop("workspaceId"))

        invocation_id = d.pop("invocationId", UNSET)

        create_session_result = cls(
            id=id,
            status=status,
            device_id=device_id,
            workspace_id=workspace_id,
            invocation_id=invocation_id,
        )

        create_session_result.additional_properties = d
        return create_session_result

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
