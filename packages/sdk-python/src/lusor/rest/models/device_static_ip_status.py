from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_static_ip_status_state import DeviceStaticIpStatusState
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.device_static_ip import DeviceStaticIp


T = TypeVar("T", bound="DeviceStaticIpStatus")


@_attrs_define
class DeviceStaticIpStatus:
    """
    Attributes:
        state (DeviceStaticIpStatusState):
        static (DeviceStaticIp | None | Unset): Absent while an operation is in progress.
        operation_id (str | Unset): Present while an operation is in progress. Pass it as `operation` to poll.
    """

    state: DeviceStaticIpStatusState
    static: DeviceStaticIp | None | Unset = UNSET
    operation_id: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.device_static_ip import DeviceStaticIp  # noqa: PLC0415

        state = self.state.value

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
        if static is not UNSET:
            field_dict["static"] = static
        if operation_id is not UNSET:
            field_dict["operationId"] = operation_id

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_static_ip import DeviceStaticIp  # noqa: PLC0415

        d = dict(src_dict)
        state = DeviceStaticIpStatusState(d.pop("state"))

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

        device_static_ip_status = cls(
            state=state,
            static=static,
            operation_id=operation_id,
        )

        device_static_ip_status.additional_properties = d
        return device_static_ip_status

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
