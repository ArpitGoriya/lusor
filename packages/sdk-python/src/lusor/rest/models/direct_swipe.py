from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_swipe_type import DirectSwipeType
from ..types import UNSET, Unset

T = TypeVar("T", bound="DirectSwipe")


@_attrs_define
class DirectSwipe:
    """Move a finger from one point to another.

    Attributes:
        type_ (DirectSwipeType):
        start_x (float):
        start_y (float):
        end_x (float):
        end_y (float):
        duration_ms (int | Unset): How long the move takes. Defaults to 300.
        stealth (bool | Unset): Send the swipe as human-like input, where the phone supports it.
    """

    type_: DirectSwipeType
    start_x: float
    start_y: float
    end_x: float
    end_y: float
    duration_ms: int | Unset = UNSET
    stealth: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        start_x = self.start_x

        start_y = self.start_y

        end_x = self.end_x

        end_y = self.end_y

        duration_ms = self.duration_ms

        stealth = self.stealth

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "startX": start_x,
                "startY": start_y,
                "endX": end_x,
                "endY": end_y,
            }
        )
        if duration_ms is not UNSET:
            field_dict["durationMs"] = duration_ms
        if stealth is not UNSET:
            field_dict["stealth"] = stealth

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectSwipeType(d.pop("type"))

        start_x = d.pop("startX")

        start_y = d.pop("startY")

        end_x = d.pop("endX")

        end_y = d.pop("endY")

        duration_ms = d.pop("durationMs", UNSET)

        stealth = d.pop("stealth", UNSET)

        direct_swipe = cls(
            type_=type_,
            start_x=start_x,
            start_y=start_y,
            end_x=end_x,
            end_y=end_y,
            duration_ms=duration_ms,
            stealth=stealth,
        )

        return direct_swipe
