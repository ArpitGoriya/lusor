from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="HistoryPolicy")


@_attrs_define
class HistoryPolicy:
    """The workspace plan's history limits, plus its history feature flags.

    Attributes:
        server_now (datetime.datetime): The server's clock when this was read.
        retention_days (int): Days of session history the plan keeps.
        cutoff (datetime.datetime): Sessions older than this are outside the plan's window.
        unlimited (bool): The plan keeps history without a limit.
        video_retention_days (int): Days recordings are kept.
    """

    server_now: datetime.datetime
    retention_days: int
    cutoff: datetime.datetime
    unlimited: bool
    video_retention_days: int
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        server_now = self.server_now.isoformat()

        retention_days = self.retention_days

        cutoff = self.cutoff.isoformat()

        unlimited = self.unlimited

        video_retention_days = self.video_retention_days

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "server_now": server_now,
                "retention_days": retention_days,
                "cutoff": cutoff,
                "unlimited": unlimited,
                "video_retention_days": video_retention_days,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        server_now = datetime.datetime.fromisoformat(d.pop("server_now"))

        retention_days = d.pop("retention_days")

        cutoff = datetime.datetime.fromisoformat(d.pop("cutoff"))

        unlimited = d.pop("unlimited")

        video_retention_days = d.pop("video_retention_days")

        history_policy = cls(
            server_now=server_now,
            retention_days=retention_days,
            cutoff=cutoff,
            unlimited=unlimited,
            video_retention_days=video_retention_days,
        )

        history_policy.additional_properties = d
        return history_policy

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
