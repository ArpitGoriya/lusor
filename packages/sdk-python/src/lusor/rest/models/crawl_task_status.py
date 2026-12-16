from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.crawl_task_status_status import CrawlTaskStatusStatus
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.crawl_page import CrawlPage
    from ..models.crawl_task_status_stopped_at import CrawlTaskStatusStoppedAt


T = TypeVar("T", bound="CrawlTaskStatus")


@_attrs_define
class CrawlTaskStatus:
    """
    Attributes:
        success (bool): False once the crawl failed or was cancelled.
        id (str):
        status (CrawlTaskStatusStatus):
        completed (int): Pages stored so far.
        total (int): Pages stored so far; the crawl does not know a list's rows before it reaches them.
        credits_used (int): What the task was charged so far: the AI the crawl used, at
            twice its cost, plus Lusor cloud phone minutes and recording
            minutes. Not charged per screen.
        next_ (None | str): Always null; every page is in `data`.
        data (list[CrawlPage]): The pages stored, start page first.
        error (None | str): Why the crawl failed, or why a completed crawl stopped before its walk ended (not at its
            limit).
        expires_at (datetime.datetime | None | Unset): When the pages leave the task's history; null when the plan keeps
            them.
        live_view_url (str | Unset): A fresh watch-only link while the crawl is live and recording.
        stopped_at (CrawlTaskStatusStoppedAt | Unset): Where the walk stopped, at its limit too. Pass `handle` as
            `continueFrom` to resume.
        continues (str | Unset): The crawl this one resumed (`continueFrom`).
    """

    success: bool
    id: str
    status: CrawlTaskStatusStatus
    completed: int
    total: int
    credits_used: int
    next_: None | str
    data: list[CrawlPage]
    error: None | str
    expires_at: datetime.datetime | None | Unset = UNSET
    live_view_url: str | Unset = UNSET
    stopped_at: CrawlTaskStatusStoppedAt | Unset = UNSET
    continues: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        success = self.success

        id = self.id

        status = self.status.value

        completed = self.completed

        total = self.total

        credits_used = self.credits_used

        next_: None | str
        next_ = self.next_

        data = []
        for data_item_data in self.data:
            data_item = data_item_data.to_dict()
            data.append(data_item)

        error: None | str
        error = self.error

        expires_at: None | str | Unset
        if isinstance(self.expires_at, Unset):
            expires_at = UNSET
        elif isinstance(self.expires_at, datetime.datetime):
            expires_at = self.expires_at.isoformat()
        else:
            expires_at = self.expires_at

        live_view_url = self.live_view_url

        stopped_at: dict[str, Any] | Unset = UNSET
        if not isinstance(self.stopped_at, Unset):
            stopped_at = self.stopped_at.to_dict()

        continues = self.continues

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "success": success,
                "id": id,
                "status": status,
                "completed": completed,
                "total": total,
                "creditsUsed": credits_used,
                "next": next_,
                "data": data,
                "error": error,
            }
        )
        if expires_at is not UNSET:
            field_dict["expiresAt"] = expires_at
        if live_view_url is not UNSET:
            field_dict["liveViewUrl"] = live_view_url
        if stopped_at is not UNSET:
            field_dict["stoppedAt"] = stopped_at
        if continues is not UNSET:
            field_dict["continues"] = continues

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.crawl_page import CrawlPage  # noqa: PLC0415
        from ..models.crawl_task_status_stopped_at import CrawlTaskStatusStoppedAt  # noqa: PLC0415

        d = dict(src_dict)
        success = d.pop("success")

        id = d.pop("id")

        status = CrawlTaskStatusStatus(d.pop("status"))

        completed = d.pop("completed")

        total = d.pop("total")

        credits_used = d.pop("creditsUsed")

        def _parse_next_(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        next_ = _parse_next_(d.pop("next"))

        data = []
        _data = d.pop("data")
        for data_item_data in _data:
            data_item = CrawlPage.from_dict(data_item_data)

            data.append(data_item)

        def _parse_error(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        error = _parse_error(d.pop("error"))

        def _parse_expires_at(data: object) -> datetime.datetime | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                expires_at_type_0 = datetime.datetime.fromisoformat(data)

                return expires_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None | Unset, data)

        expires_at = _parse_expires_at(d.pop("expiresAt", UNSET))

        live_view_url = d.pop("liveViewUrl", UNSET)

        _stopped_at = d.pop("stoppedAt", UNSET)
        stopped_at: CrawlTaskStatusStoppedAt | Unset
        if isinstance(_stopped_at, Unset):
            stopped_at = UNSET
        else:
            stopped_at = CrawlTaskStatusStoppedAt.from_dict(_stopped_at)

        continues = d.pop("continues", UNSET)

        crawl_task_status = cls(
            success=success,
            id=id,
            status=status,
            completed=completed,
            total=total,
            credits_used=credits_used,
            next_=next_,
            data=data,
            error=error,
            expires_at=expires_at,
            live_view_url=live_view_url,
            stopped_at=stopped_at,
            continues=continues,
        )

        crawl_task_status.additional_properties = d
        return crawl_task_status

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
