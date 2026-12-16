from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.scrape_screenshot_format_type import ScrapeScreenshotFormatType
from ..types import UNSET, Unset

T = TypeVar("T", bound="ScrapeScreenshotFormat")


@_attrs_define
class ScrapeScreenshotFormat:
    """The screen's picture. With `fullPage: true` the document also
    carries `screenshots`, one picture per screen read, top to bottom.

        Attributes:
            type_ (ScrapeScreenshotFormatType):
            full_page (bool | Unset):
    """

    type_: ScrapeScreenshotFormatType
    full_page: bool | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        full_page = self.full_page

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "type": type_,
            }
        )
        if full_page is not UNSET:
            field_dict["fullPage"] = full_page

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = ScrapeScreenshotFormatType(d.pop("type"))

        full_page = d.pop("fullPage", UNSET)

        scrape_screenshot_format = cls(
            type_=type_,
            full_page=full_page,
        )

        scrape_screenshot_format.additional_properties = d
        return scrape_screenshot_format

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
