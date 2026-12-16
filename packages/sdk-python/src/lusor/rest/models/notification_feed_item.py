from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.notification_feed_item_firings_item import NotificationFeedItemFiringsItem


T = TypeVar("T", bound="NotificationFeedItem")


@_attrs_define
class NotificationFeedItem:
    """
    Attributes:
        id (str):
        device_id (str):
        kind (str): `created`, `updated` or `removed`.
        key (str): The phone's key for the notification.
        package (str):
        app_name (None | str):
        title (None | str):
        text (None | str):
        sub_text (None | str):
        posted_at (datetime.datetime):
        received_at (datetime.datetime):
        actions (Any): The notification's action buttons, as the phone reported them.
        replyable (bool):
        firings (list[NotificationFeedItemFiringsItem]): The rules that fired on this notification.
    """

    id: str
    device_id: str
    kind: str
    key: str
    package: str
    app_name: None | str
    title: None | str
    text: None | str
    sub_text: None | str
    posted_at: datetime.datetime
    received_at: datetime.datetime
    actions: Any
    replyable: bool
    firings: list[NotificationFeedItemFiringsItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        device_id = self.device_id

        kind = self.kind

        key = self.key

        package = self.package

        app_name: None | str
        app_name = self.app_name

        title: None | str
        title = self.title

        text: None | str
        text = self.text

        sub_text: None | str
        sub_text = self.sub_text

        posted_at = self.posted_at.isoformat()

        received_at = self.received_at.isoformat()

        actions = self.actions

        replyable = self.replyable

        firings = []
        for firings_item_data in self.firings:
            firings_item = firings_item_data.to_dict()
            firings.append(firings_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "deviceId": device_id,
                "kind": kind,
                "key": key,
                "package": package,
                "appName": app_name,
                "title": title,
                "text": text,
                "subText": sub_text,
                "postedAt": posted_at,
                "receivedAt": received_at,
                "actions": actions,
                "replyable": replyable,
                "firings": firings,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.notification_feed_item_firings_item import NotificationFeedItemFiringsItem  # noqa: PLC0415

        d = dict(src_dict)
        id = d.pop("id")

        device_id = d.pop("deviceId")

        kind = d.pop("kind")

        key = d.pop("key")

        package = d.pop("package")

        def _parse_app_name(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        app_name = _parse_app_name(d.pop("appName"))

        def _parse_title(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        title = _parse_title(d.pop("title"))

        def _parse_text(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        text = _parse_text(d.pop("text"))

        def _parse_sub_text(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        sub_text = _parse_sub_text(d.pop("subText"))

        posted_at = datetime.datetime.fromisoformat(d.pop("postedAt"))

        received_at = datetime.datetime.fromisoformat(d.pop("receivedAt"))

        actions = d.pop("actions")

        replyable = d.pop("replyable")

        firings = []
        _firings = d.pop("firings")
        for firings_item_data in _firings:
            firings_item = NotificationFeedItemFiringsItem.from_dict(firings_item_data)

            firings.append(firings_item)

        notification_feed_item = cls(
            id=id,
            device_id=device_id,
            kind=kind,
            key=key,
            package=package,
            app_name=app_name,
            title=title,
            text=text,
            sub_text=sub_text,
            posted_at=posted_at,
            received_at=received_at,
            actions=actions,
            replyable=replyable,
            firings=firings,
        )

        notification_feed_item.additional_properties = d
        return notification_feed_item

    @property
    def additional_keys(self) -> list[str]:
        return list(self.additional_properties.keys())

    def __getitem__(self, key: str) -> Any:
        return self.additional_properties[key]

    def __setitem__(self, key: str, value: Any) -> None:
        self.additional_properties[key] = value

    def __delitem__(self, key: str) -> None:
        del self.additional_properties[key]

    def __contains__(self, key: str) -> bool:
        return key in self.additional_properties
