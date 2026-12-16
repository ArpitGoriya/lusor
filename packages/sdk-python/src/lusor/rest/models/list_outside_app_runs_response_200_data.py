from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.agent_turn import AgentTurn
    from ..models.list_outside_app_runs_response_200_data_thread import ListOutsideAppRunsResponse200DataThread


T = TypeVar("T", bound="ListOutsideAppRunsResponse200Data")


@_attrs_define
class ListOutsideAppRunsResponse200Data:
    """
    Attributes:
        turns (list[AgentTurn]): Oldest-first, so the client prepends the array verbatim.
        next_cursor (None | str):
        has_more (bool):
        thread (ListOutsideAppRunsResponse200DataThread):
    """

    turns: list[AgentTurn]
    next_cursor: None | str
    has_more: bool
    thread: ListOutsideAppRunsResponse200DataThread
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        turns = []
        for turns_item_data in self.turns:
            turns_item = turns_item_data.to_dict()
            turns.append(turns_item)

        next_cursor: None | str
        next_cursor = self.next_cursor

        has_more = self.has_more

        thread = self.thread.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "turns": turns,
                "nextCursor": next_cursor,
                "hasMore": has_more,
                "thread": thread,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.agent_turn import AgentTurn  # noqa: PLC0415
        from ..models.list_outside_app_runs_response_200_data_thread import ListOutsideAppRunsResponse200DataThread  # noqa: PLC0415

        d = dict(src_dict)
        turns = []
        _turns = d.pop("turns")
        for turns_item_data in _turns:
            turns_item = AgentTurn.from_dict(turns_item_data)

            turns.append(turns_item)

        def _parse_next_cursor(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        next_cursor = _parse_next_cursor(d.pop("nextCursor"))

        has_more = d.pop("hasMore")

        thread = ListOutsideAppRunsResponse200DataThread.from_dict(d.pop("thread"))

        list_outside_app_runs_response_200_data = cls(
            turns=turns,
            next_cursor=next_cursor,
            has_more=has_more,
            thread=thread,
        )

        list_outside_app_runs_response_200_data.additional_properties = d
        return list_outside_app_runs_response_200_data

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
