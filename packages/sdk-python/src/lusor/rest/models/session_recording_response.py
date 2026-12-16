from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.recording_finalization_status import RecordingFinalizationStatus
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.session_recording import SessionRecording


T = TypeVar("T", bound="SessionRecordingResponse")


@_attrs_define
class SessionRecordingResponse:
    """
    Attributes:
        data (None | SessionRecording): The playable recording, or null when there is none to play yet.
        recording_status (RecordingFinalizationStatus): `absent`: no recording. `pending`: still being finalized; poll
            again.
            `complete`: finished. `failed`: finalization failed.
            `unavailable`: the phone could not record the session.
        recording_status_reason (None | str | Unset): Why finalization failed, or why the phone could not record.
            Present only when `data` is null.
    """

    data: None | SessionRecording
    recording_status: RecordingFinalizationStatus
    recording_status_reason: None | str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.session_recording import SessionRecording  # noqa: PLC0415

        data: dict[str, Any] | None
        if isinstance(self.data, SessionRecording):
            data = self.data.to_dict()
        else:
            data = self.data

        recording_status = self.recording_status.value

        recording_status_reason: None | str | Unset
        if isinstance(self.recording_status_reason, Unset):
            recording_status_reason = UNSET
        else:
            recording_status_reason = self.recording_status_reason

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "data": data,
                "recording_status": recording_status,
            }
        )
        if recording_status_reason is not UNSET:
            field_dict["recording_status_reason"] = recording_status_reason

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.session_recording import SessionRecording  # noqa: PLC0415

        d = dict(src_dict)

        def _parse_data(data: object) -> None | SessionRecording:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                data_type_0 = SessionRecording.from_dict(data)

                return data_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | SessionRecording, data)

        data = _parse_data(d.pop("data"))

        recording_status = RecordingFinalizationStatus(d.pop("recording_status"))

        def _parse_recording_status_reason(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        recording_status_reason = _parse_recording_status_reason(d.pop("recording_status_reason", UNSET))

        session_recording_response = cls(
            data=data,
            recording_status=recording_status,
            recording_status_reason=recording_status_reason,
        )

        session_recording_response.additional_properties = d
        return session_recording_response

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
