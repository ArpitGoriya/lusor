from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="RetargetQueuedTurnsResult")


@_attrs_define
class RetargetQueuedTurnsResult:
    """
    Attributes:
        moved (int): Turns cancelled on the old phone and sent again on the current one.
        stranded (int): Turns left waiting on the old phone because the re-send failed.
        device_id (None | str): The phone the moved turns now wait on; null when the agent has none.
        device_check_failed (bool | Unset): Phone status could not be read, so nothing was moved.
    """

    moved: int
    stranded: int
    device_id: None | str
    device_check_failed: bool | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        moved = self.moved

        stranded = self.stranded

        device_id: None | str
        device_id = self.device_id

        device_check_failed = self.device_check_failed

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "moved": moved,
                "stranded": stranded,
                "deviceId": device_id,
            }
        )
        if device_check_failed is not UNSET:
            field_dict["deviceCheckFailed"] = device_check_failed

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        moved = d.pop("moved")

        stranded = d.pop("stranded")

        def _parse_device_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        device_id = _parse_device_id(d.pop("deviceId"))

        device_check_failed = d.pop("deviceCheckFailed", UNSET)

        retarget_queued_turns_result = cls(
            moved=moved,
            stranded=stranded,
            device_id=device_id,
            device_check_failed=device_check_failed,
        )

        retarget_queued_turns_result.additional_properties = d
        return retarget_queued_turns_result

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
