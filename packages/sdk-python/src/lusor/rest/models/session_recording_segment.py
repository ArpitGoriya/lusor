from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="SessionRecordingSegment")


@_attrs_define
class SessionRecordingSegment:
    """
    Attributes:
        url (str): Signed URL of the MP4 segment.
        start_offset_ms (float): Offset of the segment from the start of the recording.
        duration_ms (float):
        width (int | None):
        height (int | None):
        expires_at (int): When `url` stops working, in Unix seconds.
    """

    url: str
    start_offset_ms: float
    duration_ms: float
    width: int | None
    height: int | None
    expires_at: int
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        url = self.url

        start_offset_ms = self.start_offset_ms

        duration_ms = self.duration_ms

        width: int | None
        width = self.width

        height: int | None
        height = self.height

        expires_at = self.expires_at

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "url": url,
                "start_offset_ms": start_offset_ms,
                "duration_ms": duration_ms,
                "width": width,
                "height": height,
                "expires_at": expires_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        url = d.pop("url")

        start_offset_ms = d.pop("start_offset_ms")

        duration_ms = d.pop("duration_ms")

        def _parse_width(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        width = _parse_width(d.pop("width"))

        def _parse_height(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        height = _parse_height(d.pop("height"))

        expires_at = d.pop("expires_at")

        session_recording_segment = cls(
            url=url,
            start_offset_ms=start_offset_ms,
            duration_ms=duration_ms,
            width=width,
            height=height,
            expires_at=expires_at,
        )

        session_recording_segment.additional_properties = d
        return session_recording_segment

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
