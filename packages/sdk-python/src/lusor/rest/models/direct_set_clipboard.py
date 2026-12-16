from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_set_clipboard_type import DirectSetClipboardType

T = TypeVar("T", bound="DirectSetClipboard")


@_attrs_define
class DirectSetClipboard:
    """Set the phone's clipboard to `text`. `app://clipboard` reads it
    back. An iPhone or a full-access Android phone sets it; another phone
    fails the action with `not_supported`.

        Attributes:
            type_ (DirectSetClipboardType):
            text (str): At most 64 KiB (65,536 bytes) of UTF-8, with no NUL character.
                An empty string empties the clipboard.
    """

    type_: DirectSetClipboardType
    text: str

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        text = self.text

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "text": text,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectSetClipboardType(d.pop("type"))

        text = d.pop("text")

        direct_set_clipboard = cls(
            type_=type_,
            text=text,
        )

        return direct_set_clipboard
