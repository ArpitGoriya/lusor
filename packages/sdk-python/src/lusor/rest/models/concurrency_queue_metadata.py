from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="ConcurrencyQueueMetadata")


@_attrs_define
class ConcurrencyQueueMetadata:
    """Present once a task that waited for its phone has started: the phone
    was running another task, so this one queued.

        Attributes:
            concurrency_limited (bool): Always true; the task waited for its phone.
            concurrency_queue_duration_ms (float): How long the task waited for its phone, in milliseconds, from the
                request to the phone taking it.
    """

    concurrency_limited: bool
    concurrency_queue_duration_ms: float
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        concurrency_limited = self.concurrency_limited

        concurrency_queue_duration_ms = self.concurrency_queue_duration_ms

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "concurrencyLimited": concurrency_limited,
                "concurrencyQueueDurationMs": concurrency_queue_duration_ms,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        concurrency_limited = d.pop("concurrencyLimited")

        concurrency_queue_duration_ms = d.pop("concurrencyQueueDurationMs")

        concurrency_queue_metadata = cls(
            concurrency_limited=concurrency_limited,
            concurrency_queue_duration_ms=concurrency_queue_duration_ms,
        )

        concurrency_queue_metadata.additional_properties = d
        return concurrency_queue_metadata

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
