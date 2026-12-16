from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_geo_apply_type_0_state import DeviceGeoApplyType0State
from ..types import UNSET, Unset

T = TypeVar("T", bound="DeviceGeoApplyType0")


@_attrs_define
class DeviceGeoApplyType0:
    """Override mode only. Whether the phone has been given the override.

    Attributes:
        state (DeviceGeoApplyType0State):
        reason (str | Unset): `held` only: `lifecycle` (restarting or resetting; applied when it finishes) or `no_pad`.
        error (str | Unset): `failed` only: `geo_apply_failed`. Send the PUT again to retry.
    """

    state: DeviceGeoApplyType0State
    reason: str | Unset = UNSET
    error: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        state = self.state.value

        reason = self.reason

        error = self.error

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "state": state,
            }
        )
        if reason is not UNSET:
            field_dict["reason"] = reason
        if error is not UNSET:
            field_dict["error"] = error

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        state = DeviceGeoApplyType0State(d.pop("state"))

        reason = d.pop("reason", UNSET)

        error = d.pop("error", UNSET)

        device_geo_apply_type_0 = cls(
            state=state,
            reason=reason,
            error=error,
        )

        device_geo_apply_type_0.additional_properties = d
        return device_geo_apply_type_0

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
