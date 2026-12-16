from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_fill_ref_type import DirectFillRefType
from ..types import UNSET, Unset

T = TypeVar("T", bound="DirectFillRef")


@_attrs_define
class DirectFillRef:
    """Focus the element identified by generational snapshot `ref` (`e0`,
    `@e0`, or `s<seq>:e0`) and type `text`. Clears the field first by
    default (`clear: true`). When the ref is stale, nothing is tapped or
    typed and the turn fails with `stale_ref` carrying the fresh `screen`.

        Attributes:
            type_ (DirectFillRefType):
            ref (str): Snapshot element ref such as `e0`, `@e0`, or `s1:e0`.
            text (str):
            seq (int | Unset): Optional expected snapshot `seq`; must match if `ref` also carries an inline `s<seq>:`
                prefix.
            clear (bool | Unset): Clear the field before typing. Defaults to true.
            stealth (bool | Unset): Focus and type as human-like input, where the phone supports it.
    """

    type_: DirectFillRefType
    ref: str
    text: str
    seq: int | Unset = UNSET
    clear: bool | Unset = UNSET
    stealth: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        ref = self.ref

        text = self.text

        seq = self.seq

        clear = self.clear

        stealth = self.stealth

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "ref": ref,
                "text": text,
            }
        )
        if seq is not UNSET:
            field_dict["seq"] = seq
        if clear is not UNSET:
            field_dict["clear"] = clear
        if stealth is not UNSET:
            field_dict["stealth"] = stealth

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectFillRefType(d.pop("type"))

        ref = d.pop("ref")

        text = d.pop("text")

        seq = d.pop("seq", UNSET)

        clear = d.pop("clear", UNSET)

        stealth = d.pop("stealth", UNSET)

        direct_fill_ref = cls(
            type_=type_,
            ref=ref,
            text=text,
            seq=seq,
            clear=clear,
            stealth=stealth,
        )

        return direct_fill_ref
