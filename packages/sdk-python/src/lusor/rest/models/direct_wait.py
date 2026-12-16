from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_wait_type import DirectWaitType

T = TypeVar("T", bound="DirectWait")


@_attrs_define
class DirectWait:
    """Wait before the next action.

    Attributes:
        type_ (DirectWaitType):
        ms (int):
    """

    type_: DirectWaitType
    ms: int

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        ms = self.ms

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "ms": ms,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectWaitType(d.pop("type"))

        ms = d.pop("ms")

        direct_wait = cls(
            type_=type_,
            ms=ms,
        )

        return direct_wait
