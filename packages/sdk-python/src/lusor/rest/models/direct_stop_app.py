from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_stop_app_type import DirectStopAppType

T = TypeVar("T", bound="DirectStopApp")


@_attrs_define
class DirectStopApp:
    """Stop an app by its package or bundle id. On Android it needs a phone
    with privileged access.

        Attributes:
            type_ (DirectStopAppType):
            app (str):
    """

    type_: DirectStopAppType
    app: str

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        app = self.app

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "app": app,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        type_ = DirectStopAppType(d.pop("type"))

        app = d.pop("app")

        direct_stop_app = cls(
            type_=type_,
            app=app,
        )

        return direct_stop_app
