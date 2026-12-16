from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

T = TypeVar("T", bound="SessionArtifactsScreenshotsItem")


@_attrs_define
class SessionArtifactsScreenshotsItem:
    """
    Attributes:
        id (str):
        r_2_key (str): Storage key of the screenshot.
        timestamp (datetime.datetime):
        step_index (int | None | Unset):
    """

    id: str
    r_2_key: str
    timestamp: datetime.datetime
    step_index: int | None | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        r_2_key = self.r_2_key

        timestamp = self.timestamp.isoformat()

        step_index: int | None | Unset
        if isinstance(self.step_index, Unset):
            step_index = UNSET
        else:
            step_index = self.step_index

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "r2Key": r_2_key,
                "timestamp": timestamp,
            }
        )
        if step_index is not UNSET:
            field_dict["stepIndex"] = step_index

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = d.pop("id")

        r_2_key = d.pop("r2Key")

        timestamp = datetime.datetime.fromisoformat(d.pop("timestamp"))

        def _parse_step_index(data: object) -> int | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(int | None | Unset, data)

        step_index = _parse_step_index(d.pop("stepIndex", UNSET))

        session_artifacts_screenshots_item = cls(
            id=id,
            r_2_key=r_2_key,
            timestamp=timestamp,
            step_index=step_index,
        )

        session_artifacts_screenshots_item.additional_properties = d
        return session_artifacts_screenshots_item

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
