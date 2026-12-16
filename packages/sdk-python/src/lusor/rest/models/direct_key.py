from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_key_key import DirectKeyKey
from ..models.direct_key_type import DirectKeyType

T = TypeVar("T", bound="DirectKey")


@_attrs_define
class DirectKey:
    """Press a key by name. On iPhone only `Enter` and `Search` are available.

    Attributes:
        type_ (DirectKeyType):
        key (DirectKeyKey):
    """

    type_: DirectKeyType
    key: DirectKeyKey

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        key = self.key.value

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "key": key,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectKeyType(d.pop("type"))

        key = DirectKeyKey(d.pop("key"))

        direct_key = cls(
            type_=type_,
            key=key,
        )

        return direct_key
