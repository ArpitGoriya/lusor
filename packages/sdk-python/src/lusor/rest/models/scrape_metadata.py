from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="ScrapeMetadata")


@_attrs_define
class ScrapeMetadata:
    """
    Attributes:
        scrape_id (str): The task id, which is also the id of its session.
        url (str): The address of the screen the read ended on. A read that does not
            reach the address it was given fails, so a completed task answers
            the address it followed.
        source_url (str): The address the task was given, as written.
        duration_ms (float): How long the read took, in milliseconds.
        title (str | Unset): The screen's navigation-bar title, when the read found one.
        app (str | Unset): The foreground app's id, when the read named one.
        device (str | Unset): The phone the task ran on.
        unverified (list[str] | Unset): The `json` values the page's text did not show, each answered as
            `null` in `json` and named by its JSON path (`version`,
            `rows[1].value`). A value the read found nothing for is `null`
            without being listed here, and a boolean is never listed. Present
            only when `json` was asked for and at least one value is listed.
        screens_read (int | Unset): How many screens of the page were read: 1 for a page that does
            not scroll, at most `maxScreens`.
        reached_end (bool | Unset): Whether the read reached the page's end: true when a page move
            after the last screen read found the page no longer moving, false
            when `maxScreens` stopped the read first.
        concurrency_limited (bool | Unset): True when the task waited for its phone, which was running another
            task. Absent when the phone was free.
        concurrency_queue_duration_ms (float | Unset): How long the task waited for its phone, in milliseconds, from the
            request to the phone taking it. Present with `concurrencyLimited`.
        credits_used (int | Unset): What the scrape's task was charged so far: the AI the scrape used,
            at twice its cost, 4 more for `{type: "json"}` when it completed,
            and any turn on it. Not charged per screen.
    """

    scrape_id: str
    url: str
    source_url: str
    duration_ms: float
    title: str | Unset = UNSET
    app: str | Unset = UNSET
    device: str | Unset = UNSET
    unverified: list[str] | Unset = UNSET
    screens_read: int | Unset = UNSET
    reached_end: bool | Unset = UNSET
    concurrency_limited: bool | Unset = UNSET
    concurrency_queue_duration_ms: float | Unset = UNSET
    credits_used: int | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        scrape_id = self.scrape_id

        url = self.url

        source_url = self.source_url

        duration_ms = self.duration_ms

        title = self.title

        app = self.app

        device = self.device

        unverified: list[str] | Unset = UNSET
        if not isinstance(self.unverified, Unset):
            unverified = self.unverified

        screens_read = self.screens_read

        reached_end = self.reached_end

        concurrency_limited = self.concurrency_limited

        concurrency_queue_duration_ms = self.concurrency_queue_duration_ms

        credits_used = self.credits_used

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "scrapeId": scrape_id,
                "url": url,
                "sourceURL": source_url,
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
        if screens_read is not UNSET:
            field_dict["screensRead"] = screens_read
        if reached_end is not UNSET:
            field_dict["reachedEnd"] = reached_end
        if concurrency_limited is not UNSET:
            field_dict["concurrencyLimited"] = concurrency_limited
        if concurrency_queue_duration_ms is not UNSET:
            field_dict["concurrencyQueueDurationMs"] = concurrency_queue_duration_ms
        if credits_used is not UNSET:
            field_dict["creditsUsed"] = credits_used

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        scrape_id = d.pop("scrapeId")

        url = d.pop("url")

        source_url = d.pop("sourceURL")

        duration_ms = d.pop("durationMs")

        title = d.pop("title", UNSET)

        app = d.pop("app", UNSET)

        device = d.pop("device", UNSET)

        unverified = cast(list[str], d.pop("unverified", UNSET))

        screens_read = d.pop("screensRead", UNSET)

        reached_end = d.pop("reachedEnd", UNSET)

        concurrency_limited = d.pop("concurrencyLimited", UNSET)

        concurrency_queue_duration_ms = d.pop("concurrencyQueueDurationMs", UNSET)

        credits_used = d.pop("creditsUsed", UNSET)

        scrape_metadata = cls(
            scrape_id=scrape_id,
            url=url,
            source_url=source_url,
            duration_ms=duration_ms,
            title=title,
            app=app,
            device=device,
            unverified=unverified,
            screens_read=screens_read,
            reached_end=reached_end,
            concurrency_limited=concurrency_limited,
            concurrency_queue_duration_ms=concurrency_queue_duration_ms,
            credits_used=credits_used,
        )

        scrape_metadata.additional_properties = d
        return scrape_metadata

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
