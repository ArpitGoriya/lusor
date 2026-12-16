from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="CrawlTaskStatusStoppedAt")


@_attrs_define
class CrawlTaskStatusStoppedAt:
    """Where the walk stopped, at its limit too. Pass `handle` as `continueFrom` to resume.

    Attributes:
        url (str): The address of the row it stopped at, or of its list.
        handle (str): The row handle of the next row to handle.
    """

    url: str
    handle: str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        url = self.url

        handle = self.handle

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "url": url,
                "handle": handle,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        url = d.pop("url")

        handle = d.pop("handle")

        crawl_task_status_stopped_at = cls(
            url=url,
            handle=handle,
        )

        crawl_task_status_stopped_at.additional_properties = d
        return crawl_task_status_stopped_at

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
