from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.crawl_page_metadata import CrawlPageMetadata


T = TypeVar("T", bound="CrawlPage")


@_attrs_define
class CrawlPage:
    """
    Attributes:
        metadata (CrawlPageMetadata):
        markdown (str | Unset): The page as Markdown, as `POST /v1/scrape` returns it.
        warning (str | Unset): The interruptions the crawl backed out of on its way to this
            page, each with how it closed it (`haltOnInterruption`). Absent
            when it closed none.
    """

    metadata: CrawlPageMetadata
    markdown: str | Unset = UNSET
    warning: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        metadata = self.metadata.to_dict()

        markdown = self.markdown

        warning = self.warning

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "metadata": metadata,
            }
        )
        if markdown is not UNSET:
            field_dict["markdown"] = markdown
        if warning is not UNSET:
            field_dict["warning"] = warning

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.crawl_page_metadata import CrawlPageMetadata  # noqa: PLC0415

        d = dict(src_dict)
        metadata = CrawlPageMetadata.from_dict(d.pop("metadata"))

        markdown = d.pop("markdown", UNSET)

        warning = d.pop("warning", UNSET)

        crawl_page = cls(
            metadata=metadata,
            markdown=markdown,
            warning=warning,
        )

        crawl_page.additional_properties = d
        return crawl_page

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
