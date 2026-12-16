from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_control_error_type_1 import DeviceControlErrorType1
from ..models.device_control_error_type_2_type_1 import DeviceControlErrorType2Type1
from ..models.device_control_error_type_3_type_1 import DeviceControlErrorType3Type1
from ..models.device_control_in_progress_type_1 import DeviceControlInProgressType1
from ..models.device_control_in_progress_type_2_type_1 import DeviceControlInProgressType2Type1
from ..models.device_control_in_progress_type_3_type_1 import DeviceControlInProgressType3Type1
from ..models.device_control_state_type_1 import DeviceControlStateType1
from ..models.device_control_state_type_2_type_1 import DeviceControlStateType2Type1
from ..models.device_control_state_type_3_type_1 import DeviceControlStateType3Type1

if TYPE_CHECKING:
    from ..models.device_identity_fields import DeviceIdentityFields


T = TypeVar("T", bound="DeviceIdentity")


@_attrs_define
class DeviceIdentity:
    """
    Attributes:
        fields (DeviceIdentityFields): At least one field. Text fields are 1-64 letters, digits, spaces or `. _ + -`.
        state (DeviceControlStateType1 | DeviceControlStateType2Type1 | DeviceControlStateType3Type1 | None): `pending`
            while the change is applied, then `applied`, `failed` or
            `unknown`. `null` when no change was ever made.

            The reported value is the one the phone was actually given: a `failed`
            or `unknown` change never changes it.

            `unknown` means the phone may or may not have taken the change. Further
            changes are refused (`phone_busy`) until support resolves it, so an
            irreversible advertising-ID reset is never repeated on its own.
        restart_queued (bool): The values were written and the phone's restart was queued; they take effect when it
            completes.
        error (DeviceControlErrorType1 | DeviceControlErrorType2Type1 | DeviceControlErrorType3Type1 | None): Why a
            change did not apply; `null` otherwise. `phone_not_ready`,
            `phone_offline`, `task_failed` and `device_busy` are `failed` states and
            nothing was changed — set the value again to retry. `task_unconfirmed`
            and `dispatch_unconfirmed` are `unknown` states.
        in_progress (DeviceControlInProgressType1 | DeviceControlInProgressType2Type1 |
            DeviceControlInProgressType3Type1 | None): The change still being applied, if any. Another change is refused
            until it settles.
    """

    fields: DeviceIdentityFields
    state: DeviceControlStateType1 | DeviceControlStateType2Type1 | DeviceControlStateType3Type1 | None
    restart_queued: bool
    error: DeviceControlErrorType1 | DeviceControlErrorType2Type1 | DeviceControlErrorType3Type1 | None
    in_progress: (
        DeviceControlInProgressType1 | DeviceControlInProgressType2Type1 | DeviceControlInProgressType3Type1 | None
    )
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        fields = self.fields.to_dict()

        state: None | str
        if isinstance(self.state, DeviceControlStateType1):
            state = self.state.value
        elif isinstance(self.state, DeviceControlStateType2Type1):
            state = self.state.value
        elif isinstance(self.state, DeviceControlStateType3Type1):
            state = self.state.value
        else:
            state = self.state

        restart_queued = self.restart_queued

        error: None | str
        if isinstance(self.error, DeviceControlErrorType1):
            error = self.error.value
        elif isinstance(self.error, DeviceControlErrorType2Type1):
            error = self.error.value
        elif isinstance(self.error, DeviceControlErrorType3Type1):
            error = self.error.value
        else:
            error = self.error

        in_progress: None | str
        if isinstance(self.in_progress, DeviceControlInProgressType1):
            in_progress = self.in_progress.value
        elif isinstance(self.in_progress, DeviceControlInProgressType2Type1):
            in_progress = self.in_progress.value
        elif isinstance(self.in_progress, DeviceControlInProgressType3Type1):
            in_progress = self.in_progress.value
        else:
            in_progress = self.in_progress

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "fields": fields,
                "state": state,
                "restartQueued": restart_queued,
                "error": error,
                "inProgress": in_progress,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_identity_fields import DeviceIdentityFields  # noqa: PLC0415

        d = dict(src_dict)
        fields = DeviceIdentityFields.from_dict(d.pop("fields"))

        def _parse_state(
            data: object,
        ) -> DeviceControlStateType1 | DeviceControlStateType2Type1 | DeviceControlStateType3Type1 | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_state_type_1 = DeviceControlStateType1(data)

                return componentsschemas_device_control_state_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_state_type_2_type_1 = DeviceControlStateType2Type1(data)

                return componentsschemas_device_control_state_type_2_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_state_type_3_type_1 = DeviceControlStateType3Type1(data)

                return componentsschemas_device_control_state_type_3_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(
                DeviceControlStateType1 | DeviceControlStateType2Type1 | DeviceControlStateType3Type1 | None, data
            )

        state = _parse_state(d.pop("state"))

        restart_queued = d.pop("restartQueued")

        def _parse_error(
            data: object,
        ) -> DeviceControlErrorType1 | DeviceControlErrorType2Type1 | DeviceControlErrorType3Type1 | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_error_type_1 = DeviceControlErrorType1(data)

                return componentsschemas_device_control_error_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_error_type_2_type_1 = DeviceControlErrorType2Type1(data)

                return componentsschemas_device_control_error_type_2_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_error_type_3_type_1 = DeviceControlErrorType3Type1(data)

                return componentsschemas_device_control_error_type_3_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(
                DeviceControlErrorType1 | DeviceControlErrorType2Type1 | DeviceControlErrorType3Type1 | None, data
            )

        error = _parse_error(d.pop("error"))

        def _parse_in_progress(
            data: object,
        ) -> (
            DeviceControlInProgressType1 | DeviceControlInProgressType2Type1 | DeviceControlInProgressType3Type1 | None
        ):
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_in_progress_type_1 = DeviceControlInProgressType1(data)

                return componentsschemas_device_control_in_progress_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_in_progress_type_2_type_1 = DeviceControlInProgressType2Type1(data)

                return componentsschemas_device_control_in_progress_type_2_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                componentsschemas_device_control_in_progress_type_3_type_1 = DeviceControlInProgressType3Type1(data)

                return componentsschemas_device_control_in_progress_type_3_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(
                DeviceControlInProgressType1
                | DeviceControlInProgressType2Type1
                | DeviceControlInProgressType3Type1
                | None,
                data,
            )

        in_progress = _parse_in_progress(d.pop("inProgress"))

        device_identity = cls(
            fields=fields,
            state=state,
            restart_queued=restart_queued,
            error=error,
            in_progress=in_progress,
        )

        device_identity.additional_properties = d
        return device_identity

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
