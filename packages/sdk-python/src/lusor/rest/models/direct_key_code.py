from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_key_code_type import DirectKeyCodeType

T = TypeVar("T", bound="DirectKeyCode")


@_attrs_define
class DirectKeyCode:
    """Press an Android key by its key code. Not available on iPhone.

    Attributes:
        type_ (DirectKeyCodeType):
        key_code (int):
    """

    type_: DirectKeyCodeType
    key_code: int

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        key_code = self.key_code

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "keyCode": key_code,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectKeyCodeType(d.pop("type"))

        key_code = d.pop("keyCode")

        direct_key_code = cls(
            type_=type_,
            key_code=key_code,
        )

        return direct_key_code
