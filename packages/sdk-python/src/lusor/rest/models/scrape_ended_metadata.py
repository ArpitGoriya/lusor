from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="ScrapeEndedMetadata")


@_attrs_define
class ScrapeEndedMetadata:
    """A scrape or search that failed or was cancelled: what its task was
    charged, and its queue wait when it waited for its phone. Absent when
    the charge could not be read.

        Attributes:
            credits_used (int): Credits charged to this task in the ledger so far, including any
                turns on it.
            concurrency_limited (bool | Unset): True when the task waited for its phone.
            concurrency_queue_duration_ms (float | Unset): How long the task waited for its phone, in milliseconds. Present
                with `concurrencyLimited`.
    """

    credits_used: int
    concurrency_limited: bool | Unset = UNSET
    concurrency_queue_duration_ms: float | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        credits_used = self.credits_used

        concurrency_limited = self.concurrency_limited

        concurrency_queue_duration_ms = self.concurrency_queue_duration_ms

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "creditsUsed": credits_used,
            }
        )
        if concurrency_limited is not UNSET:
            field_dict["concurrencyLimited"] = concurrency_limited
        if concurrency_queue_duration_ms is not UNSET:
            field_dict["concurrencyQueueDurationMs"] = concurrency_queue_duration_ms

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        credits_used = d.pop("creditsUsed")

        concurrency_limited = d.pop("concurrencyLimited", UNSET)

        concurrency_queue_duration_ms = d.pop("concurrencyQueueDurationMs", UNSET)

        scrape_ended_metadata = cls(
            credits_used=credits_used,
            concurrency_limited=concurrency_limited,
            concurrency_queue_duration_ms=concurrency_queue_duration_ms,
        )

        scrape_ended_metadata.additional_properties = d
        return scrape_ended_metadata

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
