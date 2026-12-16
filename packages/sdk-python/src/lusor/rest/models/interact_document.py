from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.interact_document_json import InteractDocumentJson
    from ..models.interact_document_metadata import InteractDocumentMetadata


T = TypeVar("T", bound="InteractDocument")


@_attrs_define
class InteractDocument:
    """The document of the screen a completed turn ended on, in the shape a
    scrape answers. Present only when the turn was sent with `formats`.
    The screen is read once, as a scrape with `maxScreens: 1`.

        Attributes:
            metadata (InteractDocumentMetadata):
            markdown (str | Unset): The screen as Markdown. Present when `markdown` was asked for.
            json (InteractDocumentJson | Unset): The asked-for fields, read off the screen. Present when
                `{type: "json", schema}` was asked for.
            screenshot (str | Unset): The screen's picture, a PNG, as `screenshot` is on a scrape: an
                `https` link valid for 24 hours, or an inline
                `data:image/png;base64,…` URL. Present when a screenshot was asked
                for.
            screenshots (list[str] | Unset): With `{type: "screenshot", fullPage: true}`, the one screen read,
                in the same form as `screenshot`.
    """

    metadata: InteractDocumentMetadata
    markdown: str | Unset = UNSET
    json: InteractDocumentJson | Unset = UNSET
    screenshot: str | Unset = UNSET
    screenshots: list[str] | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        metadata = self.metadata.to_dict()

        markdown = self.markdown

        json: dict[str, Any] | Unset = UNSET
        if not isinstance(self.json, Unset):
            json = self.json.to_dict()

        screenshot = self.screenshot

        screenshots: list[str] | Unset = UNSET
        if not isinstance(self.screenshots, Unset):
            screenshots = self.screenshots

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "metadata": metadata,
            }
        )
        if markdown is not UNSET:
            field_dict["markdown"] = markdown
        if json is not UNSET:
            field_dict["json"] = json
        if screenshot is not UNSET:
            field_dict["screenshot"] = screenshot
        if screenshots is not UNSET:
            field_dict["screenshots"] = screenshots

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.interact_document_json import InteractDocumentJson  # noqa: PLC0415
        from ..models.interact_document_metadata import InteractDocumentMetadata  # noqa: PLC0415

        d = dict(src_dict)
        metadata = InteractDocumentMetadata.from_dict(d.pop("metadata"))

        markdown = d.pop("markdown", UNSET)

        _json = d.pop("json", UNSET)
        json: InteractDocumentJson | Unset
        if isinstance(_json, Unset):
            json = UNSET
        else:
            json = InteractDocumentJson.from_dict(_json)

        screenshot = d.pop("screenshot", UNSET)

        screenshots = cast(list[str], d.pop("screenshots", UNSET))

        interact_document = cls(
            metadata=metadata,
            markdown=markdown,
            json=json,
            screenshot=screenshot,
            screenshots=screenshots,
        )

        interact_document.additional_properties = d
        return interact_document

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
