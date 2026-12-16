from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_reset_state import DeviceResetState

if TYPE_CHECKING:
    from ..models.device_reset_internet_type_1 import DeviceResetInternetType1


T = TypeVar("T", bound="DeviceReset")


@_attrs_define
class DeviceReset:
    """
    Attributes:
        device_id (str):
        attempt (int):
        state (DeviceResetState):
        reason (None | str):
        device_status (None | str):
        internet (DeviceResetInternetType1 | None): How the phone's Internet connection was restored after the reset;
            null before it ran.
        requested_at (datetime.datetime | None):
        finished_at (datetime.datetime | None):
    """

    device_id: str
    attempt: int
    state: DeviceResetState
    reason: None | str
    device_status: None | str
    internet: DeviceResetInternetType1 | None
    requested_at: datetime.datetime | None
    finished_at: datetime.datetime | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.device_reset_internet_type_1 import DeviceResetInternetType1  # noqa: PLC0415

        device_id = self.device_id

        attempt = self.attempt

        state = self.state.value

        reason: None | str
        reason = self.reason

        device_status: None | str
        device_status = self.device_status

        internet: dict[str, Any] | None
        if isinstance(self.internet, DeviceResetInternetType1):
            internet = self.internet.to_dict()
        else:
            internet = self.internet

        requested_at: None | str
        if isinstance(self.requested_at, datetime.datetime):
            requested_at = self.requested_at.isoformat()
        else:
            requested_at = self.requested_at

        finished_at: None | str
        if isinstance(self.finished_at, datetime.datetime):
            finished_at = self.finished_at.isoformat()
        else:
            finished_at = self.finished_at

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "device_id": device_id,
                "attempt": attempt,
                "state": state,
                "reason": reason,
                "device_status": device_status,
                "internet": internet,
                "requested_at": requested_at,
                "finished_at": finished_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_reset_internet_type_1 import DeviceResetInternetType1  # noqa: PLC0415

        d = dict(src_dict)
        device_id = d.pop("device_id")

        attempt = d.pop("attempt")

        state = DeviceResetState(d.pop("state"))

        def _parse_reason(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        reason = _parse_reason(d.pop("reason"))

        def _parse_device_status(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        device_status = _parse_device_status(d.pop("device_status"))

        def _parse_internet(data: object) -> DeviceResetInternetType1 | None:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                internet_type_1 = DeviceResetInternetType1.from_dict(data)

                return internet_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(DeviceResetInternetType1 | None, data)

        internet = _parse_internet(d.pop("internet"))

        def _parse_requested_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                requested_at_type_0 = datetime.datetime.fromisoformat(data)

                return requested_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        requested_at = _parse_requested_at(d.pop("requested_at"))

        def _parse_finished_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                finished_at_type_0 = datetime.datetime.fromisoformat(data)

                return finished_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        finished_at = _parse_finished_at(d.pop("finished_at"))

        device_reset = cls(
            device_id=device_id,
            attempt=attempt,
            state=state,
            reason=reason,
            device_status=device_status,
            internet=internet,
            requested_at=requested_at,
            finished_at=finished_at,
        )

        device_reset.additional_properties = d
        return device_reset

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
