from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.session_replay_frame_event_type import SessionReplayFrameEventType

if TYPE_CHECKING:
    from ..models.session_replay_frame_event_data_type_0 import SessionReplayFrameEventDataType0


T = TypeVar("T", bound="SessionReplayFrameEvent")


@_attrs_define
class SessionReplayFrameEvent:
    """
    Attributes:
        id (str):
        type_ (SessionReplayFrameEventType):
        data (None | SessionReplayFrameEventDataType0):
        screenshot_id (str):
        step_index (int | None):
    """

    id: str
    type_: SessionReplayFrameEventType
    data: None | SessionReplayFrameEventDataType0
    screenshot_id: str
    step_index: int | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.session_replay_frame_event_data_type_0 import SessionReplayFrameEventDataType0  # noqa: PLC0415

        id = self.id

        type_ = self.type_.value

        data: dict[str, Any] | None
        if isinstance(self.data, SessionReplayFrameEventDataType0):
            data = self.data.to_dict()
        else:
            data = self.data

        screenshot_id = self.screenshot_id

        step_index: int | None
        step_index = self.step_index

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "type": type_,
                "data": data,
                "screenshotId": screenshot_id,
                "stepIndex": step_index,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.session_replay_frame_event_data_type_0 import SessionReplayFrameEventDataType0  # noqa: PLC0415

        d = dict(src_dict)
        id = d.pop("id")

        type_ = SessionReplayFrameEventType(d.pop("type"))

        def _parse_data(data: object) -> None | SessionReplayFrameEventDataType0:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                data_type_0 = SessionReplayFrameEventDataType0.from_dict(data)

                return data_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | SessionReplayFrameEventDataType0, data)

        data = _parse_data(d.pop("data"))

        screenshot_id = d.pop("screenshotId")

        def _parse_step_index(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        step_index = _parse_step_index(d.pop("stepIndex"))

        session_replay_frame_event = cls(
            id=id,
            type_=type_,
            data=data,
            screenshot_id=screenshot_id,
            step_index=step_index,
        )

        session_replay_frame_event.additional_properties = d
        return session_replay_frame_event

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
