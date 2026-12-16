from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define

from ..models.direct_open_url_type import DirectOpenUrlType
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.direct_open_url_extras import DirectOpenUrlExtras


T = TypeVar("T", bound="DirectOpenUrl")


@_attrs_define
class DirectOpenUrl:
    """Open an address in its app, or start an Android intent. Send `url`,
    `action` or both. The action returns once the phone reports the app
    started; it does not read the screen or check which screen the app
    shows.

        Attributes:
            type_ (DirectOpenUrlType):
            url (str | Unset): A custom scheme (`spotify:track:…`, `mailto:`, `tel:`, `sms:`,
                `geo:`) or a web address. It needs a scheme and a target, and is
                at most 2,048 characters of RFC 3986, percent-encoded where
                needed, with no whitespace, control characters, quotes,
                backticks, backslashes, `<`, `>`, `$`, `;` or `|`. `file:`,
                `javascript:`, `data:` and `app:` are refused. A web address
                needs a host and may not carry a user name or password. An
                iPhone opens a custom scheme only where its driver can; elsewhere
                the action fails with `not_supported`.
            app (str | Unset): The package that must handle the address or intent, such as `com.google.android.apps.maps`.
            action (str | Unset): An Android intent action, such as `android.settings.WIFI_SETTINGS`.
                Without it `url` opens with the view action. Android only: on an
                iPhone the request is a `400 bad_request` and nothing runs.
            extras (DirectOpenUrlExtras | Unset): The intent's extras: at most 16 keys, each 1 to 128 of `A-Z`,
                `a-z`, `0-9`, `_`, `.` and `-`. Each value is a finite number, a
                boolean, or a string of at most 1,024 characters with no control
                characters, quotes, backticks, backslashes, `<`, `>`, `$`, `;`,
                `|` or `&`. Android only: on an iPhone the request is a
                `400 bad_request` and nothing runs.
    """

    type_: DirectOpenUrlType
    url: str | Unset = UNSET
    app: str | Unset = UNSET
    action: str | Unset = UNSET
    extras: DirectOpenUrlExtras | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        url = self.url

        app = self.app

        action = self.action

        extras: dict[str, Any] | Unset = UNSET
        if not isinstance(self.extras, Unset):
            extras = self.extras.to_dict()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
            }
        )
        if url is not UNSET:
            field_dict["url"] = url
        if app is not UNSET:
            field_dict["app"] = app
        if action is not UNSET:
            field_dict["action"] = action
        if extras is not UNSET:
            field_dict["extras"] = extras

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.direct_open_url_extras import DirectOpenUrlExtras  # noqa: PLC0415

        d = dict(src_dict)
        type_ = DirectOpenUrlType(d.pop("type"))

        url = d.pop("url", UNSET)

        app = d.pop("app", UNSET)

        action = d.pop("action", UNSET)

        _extras = d.pop("extras", UNSET)
        extras: DirectOpenUrlExtras | Unset
        if isinstance(_extras, Unset):
            extras = UNSET
        else:
            extras = DirectOpenUrlExtras.from_dict(_extras)

        direct_open_url = cls(
            type_=type_,
            url=url,
            app=app,
            action=action,
            extras=extras,
        )

        return direct_open_url
