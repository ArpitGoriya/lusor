from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="InteractDocumentMetadata")


@_attrs_define
class InteractDocumentMetadata:
    """
    Attributes:
        scrape_id (str): The task id.
        screens_read (int): Always 1, the screen the turn ended on.
        reached_end (bool): Whether the read saw the page's end. False: the screen is read
            without moving the page.
        duration_ms (float): How long the read took, in milliseconds.
        title (str | Unset): The screen's navigation-bar title, when the read found one.
        app (str | Unset): The foreground app's id, when the read named one.
        device (str | Unset): The phone the turn ran on.
        unverified (list[str] | Unset): The `json` fields whose value the screen's text did not show, each
            answered as `null` in `json`.
    """

    scrape_id: str
    screens_read: int
    reached_end: bool
    duration_ms: float
    title: str | Unset = UNSET
    app: str | Unset = UNSET
    device: str | Unset = UNSET
    unverified: list[str] | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        scrape_id = self.scrape_id

        screens_read = self.screens_read

        reached_end = self.reached_end

        duration_ms = self.duration_ms

        title = self.title

        app = self.app

        device = self.device

        unverified: list[str] | Unset = UNSET
        if not isinstance(self.unverified, Unset):
            unverified = self.unverified

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "scrapeId": scrape_id,
                "screensRead": screens_read,
                "reachedEnd": reached_end,
                "durationMs": duration_ms,
            }
        )
        if title is not UNSET:
            field_dict["title"] = title
        if app is not UNSET:
            field_dict["app"] = app
        if device is not UNSET:
            field_dict["device"] = device
        if unverified is not UNSET:
            field_dict["unverified"] = unverified

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        scrape_id = d.pop("scrapeId")

        screens_read = d.pop("screensRead")

        reached_end = d.pop("reachedEnd")

        duration_ms = d.pop("durationMs")

        title = d.pop("title", UNSET)

        app = d.pop("app", UNSET)

        device = d.pop("device", UNSET)

        unverified = cast(list[str], d.pop("unverified", UNSET))

        interact_document_metadata = cls(
            scrape_id=scrape_id,
            screens_read=screens_read,
            reached_end=reached_end,
            duration_ms=duration_ms,
            title=title,
            app=app,
            device=device,
            unverified=unverified,
        )

        interact_document_metadata.additional_properties = d
        return interact_document_metadata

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
