from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_plain_action_type import DirectPlainActionType

T = TypeVar("T", bound="DirectPlainAction")


@_attrs_define
class DirectPlainAction:
    """An action with no fields. `clear` empties the focused field
    (Android), `back` goes back, `home` goes to the home screen, `recent`
    opens the app switcher (Android), `screenshot` returns the screen's
    picture, and `state` returns the screen's snapshot `seq` and elements
    (each with generational `ref` `e0..eN`) for `tap` and `fill`.

        Attributes:
            type_ (DirectPlainActionType):
    """

    type_: DirectPlainActionType

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectPlainActionType(d.pop("type"))

        direct_plain_action = cls(
            type_=type_,
        )

        return direct_plain_action
