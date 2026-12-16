from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="CreateAgentTurnInput")


@_attrs_define
class CreateAgentTurnInput:
    """
    Attributes:
        prompt (str):
        workspace_id (UUID | Unset): Optional for workspace-scoped API keys.
        device_id (str | Unset):
        idempotency_key (str | Unset): Body fallback; Idempotency-Key header takes precedence.
    """

    prompt: str
    workspace_id: UUID | Unset = UNSET
    device_id: str | Unset = UNSET
    idempotency_key: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        prompt = self.prompt

        workspace_id: str | Unset = UNSET
        if not isinstance(self.workspace_id, Unset):
            workspace_id = str(self.workspace_id)

        device_id = self.device_id

        idempotency_key = self.idempotency_key

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "prompt": prompt,
            }
        )
        if workspace_id is not UNSET:
            field_dict["workspaceId"] = workspace_id
        if device_id is not UNSET:
            field_dict["device_id"] = device_id
        if idempotency_key is not UNSET:
            field_dict["idempotencyKey"] = idempotency_key

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        prompt = d.pop("prompt")

        _workspace_id = d.pop("workspaceId", UNSET)
        workspace_id: UUID | Unset
        if isinstance(_workspace_id, Unset):
            workspace_id = UNSET
        else:
            workspace_id = UUID(_workspace_id)

        device_id = d.pop("device_id", UNSET)

        idempotency_key = d.pop("idempotencyKey", UNSET)

        create_agent_turn_input = cls(
            prompt=prompt,
            workspace_id=workspace_id,
            device_id=device_id,
            idempotency_key=idempotency_key,
        )

        create_agent_turn_input.additional_properties = d
        return create_agent_turn_input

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
