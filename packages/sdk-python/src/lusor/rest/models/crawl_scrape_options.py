from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.crawl_format import CrawlFormat
from ..types import UNSET, Unset

T = TypeVar("T", bound="CrawlScrapeOptions")


@_attrs_define
class CrawlScrapeOptions:
    """What each page returns.

    Attributes:
        formats (list[CrawlFormat] | Unset): What each page returns. Only `markdown` (the page as
            `POST /v1/scrape` returns it), which is also the default; any
            other format is a `400 unsupported_format`.
    """

    formats: list[CrawlFormat] | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        formats: list[str] | Unset = UNSET
        if not isinstance(self.formats, Unset):
            formats = []
            for formats_item_data in self.formats:
                formats_item = formats_item_data.value
                formats.append(formats_item)

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if formats is not UNSET:
            field_dict["formats"] = formats

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        _formats = d.pop("formats", UNSET)
        formats: list[CrawlFormat] | Unset = UNSET
        if _formats is not UNSET:
            formats = []
            for formats_item_data in _formats:
                formats_item = CrawlFormat(formats_item_data)

                formats.append(formats_item)

        crawl_scrape_options = cls(
            formats=formats,
        )

        return crawl_scrape_options
