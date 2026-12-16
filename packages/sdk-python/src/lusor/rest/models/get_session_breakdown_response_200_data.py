from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.get_session_breakdown_response_200_data_schema import GetSessionBreakdownResponse200DataSchema

if TYPE_CHECKING:
    from ..models.session_detail import SessionDetail
    from ..models.session_event import SessionEvent


T = TypeVar("T", bound="GetSessionBreakdownResponse200Data")


@_attrs_define
class GetSessionBreakdownResponse200Data:
    """
    Attributes:
        schema (GetSessionBreakdownResponse200DataSchema):
        exported_at (datetime.datetime):
        session (SessionDetail): One run. Content is kept for the workspace's history window; each
            `*ExpiresAt` field says when the matching field expires.
        events (list[SessionEvent]):
    """

    schema: GetSessionBreakdownResponse200DataSchema
    exported_at: datetime.datetime
    session: SessionDetail
    events: list[SessionEvent]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        schema = self.schema.value

        exported_at = self.exported_at.isoformat()

        session = self.session.to_dict()

        events = []
        for events_item_data in self.events:
            events_item = events_item_data.to_dict()
            events.append(events_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "schema": schema,
                "exportedAt": exported_at,
                "session": session,
                "events": events,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.session_detail import SessionDetail  # noqa: PLC0415
        from ..models.session_event import SessionEvent  # noqa: PLC0415

        d = dict(src_dict)
        schema = GetSessionBreakdownResponse200DataSchema(d.pop("schema"))

        exported_at = datetime.datetime.fromisoformat(d.pop("exportedAt"))

        session = SessionDetail.from_dict(d.pop("session"))

        events = []
        _events = d.pop("events")
        for events_item_data in _events:
            events_item = SessionEvent.from_dict(events_item_data)

            events.append(events_item)

        get_session_breakdown_response_200_data = cls(
            schema=schema,
            exported_at=exported_at,
            session=session,
            events=events,
        )

        get_session_breakdown_response_200_data.additional_properties = d
        return get_session_breakdown_response_200_data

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
