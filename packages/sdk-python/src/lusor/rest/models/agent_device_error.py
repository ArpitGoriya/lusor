from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.agent_device_error_error import AgentDeviceErrorError

T = TypeVar("T", bound="AgentDeviceError")


@_attrs_define
class AgentDeviceError:
    """A phone could not be chosen. `device_required`: the workspace has
    several phones; `no_device`: it has none; `unknown_device`: `device`
    is not one of them. `devices` lists the ids to choose from.

        Attributes:
            error (AgentDeviceErrorError):
            message (str):
            devices (list[str]):
    """

    error: AgentDeviceErrorError
    message: str
    devices: list[str]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        error = self.error.value

        message = self.message

        devices = self.devices

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "error": error,
                "message": message,
                "devices": devices,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        error = AgentDeviceErrorError(d.pop("error"))

        message = d.pop("message")

        devices = cast(list[str], d.pop("devices"))

        agent_device_error = cls(
            error=error,
            message=message,
            devices=devices,
        )

        agent_device_error.additional_properties = d
        return agent_device_error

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
