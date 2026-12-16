from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="DirectSelector")


@_attrs_define
class DirectSelector:
    """Declarative element selector for `fill`. Send exactly one of `text`,
    `desc`, or `res`, plus optional 0-based `index`.

        Attributes:
            text (str | Unset): Visible text of the element.
            desc (str | Unset): Accessibility label or content description of the element.
            res (str | Unset): Android resource id or iOS accessibility identifier of the element.
            index (int | Unset): Optional 0-based match index when multiple elements share the selector.
    """

    text: str | Unset = UNSET
    desc: str | Unset = UNSET
    res: str | Unset = UNSET
    index: int | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        text = self.text

        desc = self.desc

        res = self.res

        index = self.index

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if text is not UNSET:
            field_dict["text"] = text
        if desc is not UNSET:
            field_dict["desc"] = desc
        if res is not UNSET:
            field_dict["res"] = res
        if index is not UNSET:
            field_dict["index"] = index

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        text = d.pop("text", UNSET)

        desc = d.pop("desc", UNSET)

        res = d.pop("res", UNSET)

        index = d.pop("index", UNSET)

        direct_selector = cls(
            text=text,
            desc=desc,
            res=res,
            index=index,
        )

        return direct_selector
