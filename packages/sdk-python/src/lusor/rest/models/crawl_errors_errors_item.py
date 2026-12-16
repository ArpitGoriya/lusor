from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="CrawlErrorsErrorsItem")


@_attrs_define
class CrawlErrorsErrorsItem:
    """
    Attributes:
        id (str): The crawl's task id.
        timestamp (datetime.datetime): When the page failed; for the stop of a crawl that failed, when it ended.
        url (str):
        error (str):
    """

    id: str
    timestamp: datetime.datetime
    url: str
    error: str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        timestamp = self.timestamp.isoformat()

        url = self.url

        error = self.error

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "timestamp": timestamp,
                "url": url,
                "error": error,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = d.pop("id")

        timestamp = datetime.datetime.fromisoformat(d.pop("timestamp"))

        url = d.pop("url")

        error = d.pop("error")

        crawl_errors_errors_item = cls(
            id=id,
            timestamp=timestamp,
            url=url,
            error=error,
        )

        crawl_errors_errors_item.additional_properties = d
        return crawl_errors_errors_item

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
