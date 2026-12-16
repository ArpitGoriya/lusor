from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.session_replay_frame_event import SessionReplayFrameEvent


T = TypeVar("T", bound="SessionReplayFrame")


@_attrs_define
class SessionReplayFrame:
    """
    Attributes:
        event (SessionReplayFrameEvent):
        timestamp (datetime.datetime): When the action completed.
        frame_url (str): Signed URL of the PNG screenshot.
        expires_at (int): When `frame_url` stops working, in Unix seconds.
    """

    event: SessionReplayFrameEvent
    timestamp: datetime.datetime
    frame_url: str
    expires_at: int
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        event = self.event.to_dict()

        timestamp = self.timestamp.isoformat()

        frame_url = self.frame_url

        expires_at = self.expires_at

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "event": event,
                "timestamp": timestamp,
                "frame_url": frame_url,
                "expires_at": expires_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.session_replay_frame_event import SessionReplayFrameEvent  # noqa: PLC0415

        d = dict(src_dict)
        event = SessionReplayFrameEvent.from_dict(d.pop("event"))

        timestamp = datetime.datetime.fromisoformat(d.pop("timestamp"))

        frame_url = d.pop("frame_url")

        expires_at = d.pop("expires_at")

        session_replay_frame = cls(
            event=event,
            timestamp=timestamp,
            frame_url=frame_url,
            expires_at=expires_at,
        )

        session_replay_frame.additional_properties = d
        return session_replay_frame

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
