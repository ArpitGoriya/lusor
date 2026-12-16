from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_tap_ref_type import DirectTapRefType
from ..types import UNSET, Unset

T = TypeVar("T", bound="DirectTapRef")


@_attrs_define
class DirectTapRef:
    """Tap the element identified by generational snapshot `ref` (`e0`, `@e0`,
    or `s<seq>:e0`) from the latest `state` read. Taps box centre directly
    without an extra screen check; if `seq` is stale or the snapshot was
    invalidated, nothing is tapped and the turn fails with `stale_ref`
    carrying the fresh `screen`.

        Attributes:
            type_ (DirectTapRefType):
            ref (str): Snapshot element ref such as `e0`, `@e0`, or `s1:e0`.
            seq (int | Unset): Optional expected snapshot `seq`; must match if `ref` also carries an inline `s<seq>:`
                prefix.
            stealth (bool | Unset): Send the tap as human-like input, where the phone supports it.
    """

    type_: DirectTapRefType
    ref: str
    seq: int | Unset = UNSET
    stealth: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        ref = self.ref

        seq = self.seq

        stealth = self.stealth

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "ref": ref,
            }
        )
        if seq is not UNSET:
            field_dict["seq"] = seq
        if stealth is not UNSET:
            field_dict["stealth"] = stealth

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectTapRefType(d.pop("type"))

        ref = d.pop("ref")

        seq = d.pop("seq", UNSET)

        stealth = d.pop("stealth", UNSET)

        direct_tap_ref = cls(
            type_=type_,
            ref=ref,
            seq=seq,
            stealth=stealth,
        )

        return direct_tap_ref
