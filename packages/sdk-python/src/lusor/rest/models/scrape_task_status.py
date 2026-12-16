from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.scrape_task_status_status import ScrapeTaskStatusStatus
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.concurrency_queue_metadata import ConcurrencyQueueMetadata
    from ..models.scrape_ended_metadata import ScrapeEndedMetadata
    from ..models.scrape_metadata import ScrapeMetadata
    from ..models.scrape_task_status_json import ScrapeTaskStatusJson


T = TypeVar("T", bound="ScrapeTaskStatus")


@_attrs_define
class ScrapeTaskStatus:
    """
    Attributes:
        status (ScrapeTaskStatusStatus):
        error (None | str): Why the task failed, when it did, including the step of the
            address the screen did not match.
        markdown (str | Unset): The page as Markdown: its title, then one line per labelled
            control, top to bottom over every screen read, each row once.
            Present when `markdown` was asked for.
        json (ScrapeTaskStatusJson | Unset): The asked-for fields, read off the page. A field whose value the
            page's text does not show is `null`. Present when the task asked
            for `{type: "json", schema}`.
        screenshot (str | Unset): The first screen's own picture (the screen the address reached), a
            PNG, in one of two forms. Usually an `https` link, valid for 24
            hours from this read but never past the moment this result leaves
            the task history; read the task again for a fresh link. Otherwise
            the picture itself, inline, as a `data:image/png;base64,…` URL: a
            task whose picture could not be stored is answered that way.
            Present when a screenshot was asked for.
        screenshots (list[str] | Unset): Every screen read, top to bottom, one PNG each, in the same form
            as `screenshot`: all `https` links (valid up to 24 hours, never
            past the result's history deadline) or all inline
            `data:image/png;base64,…` URLs.
            Present when `{type: "screenshot", fullPage: true}` was asked for.
        metadata (ConcurrencyQueueMetadata | ScrapeEndedMetadata | ScrapeMetadata | Unset): The document's metadata
            (`ScrapeMetadata`) once the task completed.
            A failed or cancelled task carries `creditsUsed`, what it was
            charged (`ScrapeEndedMetadata`). A running task, and a failed or
            cancelled one, carries `concurrencyLimited` and
            `concurrencyQueueDurationMs` once it took its phone after waiting
            for it.
        live_view_url (str | Unset): A fresh watch-only link to the phone this scrape is driving.
            Present while the task is live and recording; absent once it ended,
            and on a phone that cannot serve one.
    """

    status: ScrapeTaskStatusStatus
    error: None | str
    markdown: str | Unset = UNSET
    json: ScrapeTaskStatusJson | Unset = UNSET
    screenshot: str | Unset = UNSET
    screenshots: list[str] | Unset = UNSET
    metadata: ConcurrencyQueueMetadata | ScrapeEndedMetadata | ScrapeMetadata | Unset = UNSET
    live_view_url: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.scrape_ended_metadata import ScrapeEndedMetadata  # noqa: PLC0415
        from ..models.scrape_metadata import ScrapeMetadata  # noqa: PLC0415

        status = self.status.value

        error: None | str
        error = self.error

        markdown = self.markdown

        json: dict[str, Any] | Unset = UNSET
        if not isinstance(self.json, Unset):
            json = self.json.to_dict()

        screenshot = self.screenshot

        screenshots: list[str] | Unset = UNSET
        if not isinstance(self.screenshots, Unset):
            screenshots = self.screenshots

        metadata: dict[str, Any] | Unset
        if isinstance(self.metadata, Unset):
            metadata = UNSET
        elif isinstance(self.metadata, ScrapeMetadata):
            metadata = self.metadata.to_dict()
        elif isinstance(self.metadata, ScrapeEndedMetadata):
            metadata = self.metadata.to_dict()
        else:
            metadata = self.metadata.to_dict()

        live_view_url = self.live_view_url

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "status": status,
                "error": error,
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
        if metadata is not UNSET:
            field_dict["metadata"] = metadata
        if live_view_url is not UNSET:
            field_dict["liveViewUrl"] = live_view_url

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.concurrency_queue_metadata import ConcurrencyQueueMetadata  # noqa: PLC0415
        from ..models.scrape_ended_metadata import ScrapeEndedMetadata  # noqa: PLC0415
        from ..models.scrape_metadata import ScrapeMetadata  # noqa: PLC0415
        from ..models.scrape_task_status_json import ScrapeTaskStatusJson  # noqa: PLC0415

        d = dict(src_dict)
        status = ScrapeTaskStatusStatus(d.pop("status"))

        def _parse_error(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        error = _parse_error(d.pop("error"))

        markdown = d.pop("markdown", UNSET)

        _json = d.pop("json", UNSET)
        json: ScrapeTaskStatusJson | Unset
        if isinstance(_json, Unset):
            json = UNSET
        else:
            json = ScrapeTaskStatusJson.from_dict(_json)

        screenshot = d.pop("screenshot", UNSET)

        screenshots = cast(list[str], d.pop("screenshots", UNSET))

        def _parse_metadata(data: object) -> ConcurrencyQueueMetadata | ScrapeEndedMetadata | ScrapeMetadata | Unset:
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                metadata_type_0 = ScrapeMetadata.from_dict(data)

                return metadata_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                metadata_type_1 = ScrapeEndedMetadata.from_dict(data)

                return metadata_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            if not isinstance(data, dict):
                raise TypeError()
            metadata_type_2 = ConcurrencyQueueMetadata.from_dict(data)

            return metadata_type_2

        metadata = _parse_metadata(d.pop("metadata", UNSET))

        live_view_url = d.pop("liveViewUrl", UNSET)

        scrape_task_status = cls(
            status=status,
            error=error,
            markdown=markdown,
            json=json,
            screenshot=screenshot,
            screenshots=screenshots,
            metadata=metadata,
            live_view_url=live_view_url,
        )

        scrape_task_status.additional_properties = d
        return scrape_task_status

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
