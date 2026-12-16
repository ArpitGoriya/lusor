from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.list_outside_apps_response_200_data_threads_item_app_id import (
    ListOutsideAppsResponse200DataThreadsItemAppId,
)

T = TypeVar("T", bound="ListOutsideAppsResponse200DataThreadsItem")


@_attrs_define
class ListOutsideAppsResponse200DataThreadsItem:
    """
    Attributes:
        id (str):
        label (str):
        app_id (ListOutsideAppsResponse200DataThreadsItemAppId):
        run_count (int):
        last_run_at (datetime.datetime):
        live_session_id (None | str):
    """

    id: str
    label: str
    app_id: ListOutsideAppsResponse200DataThreadsItemAppId
    run_count: int
    last_run_at: datetime.datetime
    live_session_id: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        label = self.label

        app_id = self.app_id.value

        run_count = self.run_count

        last_run_at = self.last_run_at.isoformat()

        live_session_id: None | str
        live_session_id = self.live_session_id

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "label": label,
                "appId": app_id,
                "runCount": run_count,
                "lastRunAt": last_run_at,
                "liveSessionId": live_session_id,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = d.pop("id")

        label = d.pop("label")

        app_id = ListOutsideAppsResponse200DataThreadsItemAppId(d.pop("appId"))

        run_count = d.pop("runCount")

        last_run_at = datetime.datetime.fromisoformat(d.pop("lastRunAt"))

        def _parse_live_session_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        live_session_id = _parse_live_session_id(d.pop("liveSessionId"))

        list_outside_apps_response_200_data_threads_item = cls(
            id=id,
            label=label,
            app_id=app_id,
            run_count=run_count,
            last_run_at=last_run_at,
            live_session_id=live_session_id,
        )

        list_outside_apps_response_200_data_threads_item.additional_properties = d
        return list_outside_apps_response_200_data_threads_item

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
