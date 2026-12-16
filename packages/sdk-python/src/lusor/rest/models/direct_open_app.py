from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_open_app_type import DirectOpenAppType
from ..types import UNSET, Unset

T = TypeVar("T", bound="DirectOpenApp")


@_attrs_define
class DirectOpenApp:
    """Open an app by its package or bundle id.

    Attributes:
        type_ (DirectOpenAppType):
        app (str):
        activity (str | Unset): An Android activity to open, such as `.MainActivity`. Not available on iPhone.
    """

    type_: DirectOpenAppType
    app: str
    activity: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        app = self.app

        activity = self.activity

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "app": app,
            }
        )
        if activity is not UNSET:
            field_dict["activity"] = activity

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectOpenAppType(d.pop("type"))

        app = d.pop("app")

        activity = d.pop("activity", UNSET)

        direct_open_app = cls(
            type_=type_,
            app=app,
            activity=activity,
        )

        return direct_open_app
