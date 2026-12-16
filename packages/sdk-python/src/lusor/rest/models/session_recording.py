from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.session_recording_status import SessionRecordingStatus

if TYPE_CHECKING:
    from ..models.session_recording_segment import SessionRecordingSegment


T = TypeVar("T", bound="SessionRecording")


@_attrs_define
class SessionRecording:
    """
    Attributes:
        status (SessionRecordingStatus): `partial` when the recorder did not mark the recording complete.
        stop_reason (str): Why recording stopped, or `unknown`.
        started_at_ms (float): Recording start, in Unix milliseconds.
        duration_ms (float | None): Null when the recorder did not record a duration.
        segments (list[SessionRecordingSegment]):
    """

    status: SessionRecordingStatus
    stop_reason: str
    started_at_ms: float
    duration_ms: float | None
    segments: list[SessionRecordingSegment]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        status = self.status.value

        stop_reason = self.stop_reason

        started_at_ms = self.started_at_ms

        duration_ms: float | None
        duration_ms = self.duration_ms

        segments = []
        for segments_item_data in self.segments:
            segments_item = segments_item_data.to_dict()
            segments.append(segments_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "status": status,
                "stop_reason": stop_reason,
                "started_at_ms": started_at_ms,
                "duration_ms": duration_ms,
                "segments": segments,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.session_recording_segment import SessionRecordingSegment  # noqa: PLC0415

        d = dict(src_dict)
        status = SessionRecordingStatus(d.pop("status"))

        stop_reason = d.pop("stop_reason")

        started_at_ms = d.pop("started_at_ms")

        def _parse_duration_ms(data: object) -> float | None:
            if data is None:
                return data
            return cast(float | None, data)

        duration_ms = _parse_duration_ms(d.pop("duration_ms"))

        segments = []
        _segments = d.pop("segments")
        for segments_item_data in _segments:
            segments_item = SessionRecordingSegment.from_dict(segments_item_data)

            segments.append(segments_item)

        session_recording = cls(
            status=status,
            stop_reason=stop_reason,
            started_at_ms=started_at_ms,
            duration_ms=duration_ms,
            segments=segments,
        )

        session_recording.additional_properties = d
        return session_recording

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
