from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_type_text_type import DirectTypeTextType
from ..types import UNSET, Unset

T = TypeVar("T", bound="DirectTypeText")


@_attrs_define
class DirectTypeText:
    """Type text into the field that has focus.

    Attributes:
        type_ (DirectTypeTextType):
        text (str):
        clear (bool | Unset): Clear the field first.
        stealth (bool | Unset): Type as human-like input, where the phone supports it.
    """

    type_: DirectTypeTextType
    text: str
    clear: bool | Unset = UNSET
    stealth: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        text = self.text

        clear = self.clear

        stealth = self.stealth

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "text": text,
            }
        )
        if clear is not UNSET:
            field_dict["clear"] = clear
        if stealth is not UNSET:
            field_dict["stealth"] = stealth

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectTypeTextType(d.pop("type"))

        text = d.pop("text")

        clear = d.pop("clear", UNSET)

        stealth = d.pop("stealth", UNSET)

        direct_type_text = cls(
            type_=type_,
            text=text,
            clear=clear,
            stealth=stealth,
        )

        return direct_type_text
