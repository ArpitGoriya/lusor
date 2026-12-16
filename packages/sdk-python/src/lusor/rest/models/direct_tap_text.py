from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_tap_text_type import DirectTapTextType
from ..types import UNSET, Unset

T = TypeVar("T", bound="DirectTapText")


@_attrs_define
class DirectTapText:
    """Tap an element matched by visible `text`. Optional 0-based `index`
    picks the `N`th matching element.

        Attributes:
            type_ (DirectTapTextType):
            text (str): Visible text of the element to tap.
            index (int | Unset): Optional 0-based match index when multiple elements share the selector.
            stealth (bool | Unset): Send the tap as human-like input, where the phone supports it.
    """

    type_: DirectTapTextType
    text: str
    index: int | Unset = UNSET
    stealth: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        text = self.text

        index = self.index

        stealth = self.stealth

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "text": text,
            }
        )
        if index is not UNSET:
            field_dict["index"] = index
        if stealth is not UNSET:
            field_dict["stealth"] = stealth

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectTapTextType(d.pop("type"))

        text = d.pop("text")

        index = d.pop("index", UNSET)

        stealth = d.pop("stealth", UNSET)

        direct_tap_text = cls(
            type_=type_,
            text=text,
            index=index,
            stealth=stealth,
        )

        return direct_tap_text
