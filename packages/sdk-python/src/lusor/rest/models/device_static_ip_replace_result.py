from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_static_ip_replace_result_state import DeviceStaticIpReplaceResultState
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.device_static_ip import DeviceStaticIp


T = TypeVar("T", bound="DeviceStaticIpReplaceResult")


@_attrs_define
class DeviceStaticIpReplaceResult:
    """
    Attributes:
        state (DeviceStaticIpReplaceResultState):
        replaced (bool | Unset):
        charged (bool | Unset): False for a free replacement (the old IP was flagged by Google).
        reason (str | Unset):
        static (DeviceStaticIp | None | Unset):
        operation_id (str | Unset): Present while in progress. Pass it as `operation` to poll.
    """

    state: DeviceStaticIpReplaceResultState
    replaced: bool | Unset = UNSET
    charged: bool | Unset = UNSET
    reason: str | Unset = UNSET
    static: DeviceStaticIp | None | Unset = UNSET
    operation_id: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.device_static_ip import DeviceStaticIp  # noqa: PLC0415

        state = self.state.value

        replaced = self.replaced

        charged = self.charged

        reason = self.reason

        static: dict[str, Any] | None | Unset
        if isinstance(self.static, Unset):
            static = UNSET
        elif isinstance(self.static, DeviceStaticIp):
            static = self.static.to_dict()
        else:
            static = self.static

        operation_id = self.operation_id

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "state": state,
            }
        )
        if replaced is not UNSET:
            field_dict["replaced"] = replaced
        if charged is not UNSET:
            field_dict["charged"] = charged
        if reason is not UNSET:
            field_dict["reason"] = reason
        if static is not UNSET:
            field_dict["static"] = static
        if operation_id is not UNSET:
            field_dict["operationId"] = operation_id

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_static_ip import DeviceStaticIp  # noqa: PLC0415

        d = dict(src_dict)
        state = DeviceStaticIpReplaceResultState(d.pop("state"))

        replaced = d.pop("replaced", UNSET)

        charged = d.pop("charged", UNSET)

        reason = d.pop("reason", UNSET)

        def _parse_static(data: object) -> DeviceStaticIp | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                static_type_0 = DeviceStaticIp.from_dict(data)

                return static_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(DeviceStaticIp | None | Unset, data)

        static = _parse_static(d.pop("static", UNSET))

        operation_id = d.pop("operationId", UNSET)

        device_static_ip_replace_result = cls(
            state=state,
            replaced=replaced,
            charged=charged,
            reason=reason,
            static=static,
            operation_id=operation_id,
        )

        device_static_ip_replace_result.additional_properties = d
        return device_static_ip_replace_result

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
