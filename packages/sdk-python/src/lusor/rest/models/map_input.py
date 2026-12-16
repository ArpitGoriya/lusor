from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="MapInput")


@_attrs_define
class MapInput:
    """
    Attributes:
        url (str): The app, `app://<app>`: a Lusor app name (`settings`), which
            is the app on either platform, or a raw package or bundle id,
            which is that app on its own platform only. A path
            (`app://settings/general`) keeps only the links under it.
        search (str | Unset): Keeps the links whose name or address contains these words,
            best match first: a name that is the search, then one that
            starts with it, then one that contains it.
        limit (int | Unset): The most links to return. Default: 5000.
        device (str | Unset): The phone whose platform's map to read. Optional; without it,
            the platform every phone of the workspace shares, otherwise
            both platforms.
        workspace_id (UUID | Unset): The workspace, for a key that can reach several.
    """

    url: str
    search: str | Unset = UNSET
    limit: int | Unset = 5000
    device: str | Unset = UNSET
    workspace_id: UUID | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        url = self.url

        search = self.search

        limit = self.limit

        device = self.device

        workspace_id: str | Unset = UNSET
        if not isinstance(self.workspace_id, Unset):
            workspace_id = str(self.workspace_id)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "url": url,
            }
        )
        if search is not UNSET:
            field_dict["search"] = search
        if limit is not UNSET:
            field_dict["limit"] = limit
        if device is not UNSET:
            field_dict["device"] = device
        if workspace_id is not UNSET:
            field_dict["workspaceId"] = workspace_id

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        url = d.pop("url")

        search = d.pop("search", UNSET)

        limit = d.pop("limit", UNSET)

        device = d.pop("device", UNSET)

        _workspace_id = d.pop("workspaceId", UNSET)
        workspace_id: UUID | Unset
        if isinstance(_workspace_id, Unset):
            workspace_id = UNSET
        else:
            workspace_id = UUID(_workspace_id)

        map_input = cls(
            url=url,
            search=search,
            limit=limit,
            device=device,
            workspace_id=workspace_id,
        )

        map_input.additional_properties = d
        return map_input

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
