from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_fill_selector_type import DirectFillSelectorType
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.direct_selector import DirectSelector


T = TypeVar("T", bound="DirectFillSelector")


@_attrs_define
class DirectFillSelector:
    """Focus an element matched by declarative `selector` and type `text`.
    Clears the field first by default (`clear: true`).

        Attributes:
            type_ (DirectFillSelectorType):
            selector (DirectSelector): Declarative element selector for `fill`. Send exactly one of `text`,
                `desc`, or `res`, plus optional 0-based `index`.
            text (str):
            clear (bool | Unset): Clear the field before typing. Defaults to true.
            stealth (bool | Unset): Focus and type as human-like input, where the phone supports it.
    """

    type_: DirectFillSelectorType
    selector: DirectSelector
    text: str
    clear: bool | Unset = UNSET
    stealth: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        selector = self.selector.to_dict()

        text = self.text

        clear = self.clear

        stealth = self.stealth

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "selector": selector,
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
        from ..models.direct_selector import DirectSelector  # noqa: PLC0415

        d = dict(src_dict)
        type_ = DirectFillSelectorType(d.pop("type"))

        selector = DirectSelector.from_dict(d.pop("selector"))

        text = d.pop("text")

        clear = d.pop("clear", UNSET)

        stealth = d.pop("stealth", UNSET)

        direct_fill_selector = cls(
            type_=type_,
            selector=selector,
            text=text,
            clear=clear,
            stealth=stealth,
        )

        return direct_fill_selector
