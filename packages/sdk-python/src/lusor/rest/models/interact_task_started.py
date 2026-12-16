from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="InteractTaskStarted")


@_attrs_define
class InteractTaskStarted:
    """
    Attributes:
        id (str): The task id. Read and continue it with `/v1/interact/{id}`, or,
            when the request was a scrape, read it with `GET /v1/scrape/{id}`.
        live_view_url (str | Unset): A watch-only link to the phone while the task drives it, with no
            Lusor login. Omitted when the run is not recording or the phone
            cannot serve it.
    """

    id: str
    live_view_url: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        live_view_url = self.live_view_url

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
            }
        )
        if live_view_url is not UNSET:
            field_dict["liveViewUrl"] = live_view_url

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = d.pop("id")

        live_view_url = d.pop("liveViewUrl", UNSET)

        interact_task_started = cls(
            id=id,
            live_view_url=live_view_url,
        )

        interact_task_started.additional_properties = d
        return interact_task_started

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
