from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.agent_device_input import AgentDeviceInput


T = TypeVar("T", bound="UpdateAgentInput")


@_attrs_define
class UpdateAgentInput:
    """
    Attributes:
        workspace_id (UUID | Unset): Optional for workspace-scoped API keys.
        name (str | Unset):
        color (str | Unset):
        avatar (str | Unset): Avatar id. Omit on create for a random emoji; `null` is rejected.
        description (None | str | Unset):
        model (str | Unset): Provider-qualified model id, for example `openai/gpt-6.1-sol`,
            `openai/gpt-6-luna` or `anthropic/claude-opus-5-5`. `auto` is
            stored as `deepseek/deepseek-flash`. Changing to a model turned
            off for the workspace is refused with 400 `model_hidden`; an
            agent already on one keeps it.
        devices (list[AgentDeviceInput] | Unset): An agent uses at most one device. Supplying the array
            replaces the current attachment atomically (single RPC) —
            this is the "move my agent to another phone" flow. At most
            one entry is accepted; a second is rejected with a 400.
    """

    workspace_id: UUID | Unset = UNSET
    name: str | Unset = UNSET
    color: str | Unset = UNSET
    avatar: str | Unset = UNSET
    description: None | str | Unset = UNSET
    model: str | Unset = UNSET
    devices: list[AgentDeviceInput] | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        workspace_id: str | Unset = UNSET
        if not isinstance(self.workspace_id, Unset):
            workspace_id = str(self.workspace_id)

        name = self.name

        color = self.color

        avatar = self.avatar

        description: None | str | Unset
        if isinstance(self.description, Unset):
            description = UNSET
        else:
            description = self.description

        model = self.model

        devices: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.devices, Unset):
            devices = []
            for devices_item_data in self.devices:
                devices_item = devices_item_data.to_dict()
                devices.append(devices_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update({})
        if workspace_id is not UNSET:
            field_dict["workspaceId"] = workspace_id
        if name is not UNSET:
            field_dict["name"] = name
        if color is not UNSET:
            field_dict["color"] = color
        if avatar is not UNSET:
            field_dict["avatar"] = avatar
        if description is not UNSET:
            field_dict["description"] = description
        if model is not UNSET:
            field_dict["model"] = model
        if devices is not UNSET:
            field_dict["devices"] = devices

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.agent_device_input import AgentDeviceInput  # noqa: PLC0415

        d = dict(src_dict)
        _workspace_id = d.pop("workspaceId", UNSET)
        workspace_id: UUID | Unset
        if isinstance(_workspace_id, Unset):
            workspace_id = UNSET
        else:
            workspace_id = UUID(_workspace_id)

        name = d.pop("name", UNSET)

        color = d.pop("color", UNSET)

        avatar = d.pop("avatar", UNSET)

        def _parse_description(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        description = _parse_description(d.pop("description", UNSET))

        model = d.pop("model", UNSET)

        _devices = d.pop("devices", UNSET)
        devices: list[AgentDeviceInput] | Unset = UNSET
        if _devices is not UNSET:
            devices = []
            for devices_item_data in _devices:
                devices_item = AgentDeviceInput.from_dict(devices_item_data)

                devices.append(devices_item)

        update_agent_input = cls(
            workspace_id=workspace_id,
            name=name,
            color=color,
            avatar=avatar,
            description=description,
            model=model,
            devices=devices,
        )

        update_agent_input.additional_properties = d
        return update_agent_input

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
