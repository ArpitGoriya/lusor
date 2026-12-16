from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_tap_type import DirectTapType
from ..types import UNSET, Unset

T = TypeVar("T", bound="DirectTap")


@_attrs_define
class DirectTap:
    """Tap a point.

    Attributes:
        type_ (DirectTapType):
        x (float):
        y (float):
        stealth (bool | Unset): Send the tap as human-like input, where the phone supports it.
    """

    type_: DirectTapType
    x: float
    y: float
    stealth: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        x = self.x

        y = self.y

        stealth = self.stealth

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "x": x,
                "y": y,
            }
        )
        if stealth is not UNSET:
            field_dict["stealth"] = stealth

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectTapType(d.pop("type"))

        x = d.pop("x")

        y = d.pop("y")

        stealth = d.pop("stealth", UNSET)

        direct_tap = cls(
            type_=type_,
            x=x,
            y=y,
            stealth=stealth,
        )

        return direct_tap
