from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.notification_rule_kinds_item import NotificationRuleKindsItem

if TYPE_CHECKING:
    from ..models.notification_rule_action import NotificationRuleAction


T = TypeVar("T", bound="NotificationRule")


@_attrs_define
class NotificationRule:
    """
    Attributes:
        id (UUID):
        name (str):
        enabled (bool):
        device_id (None | str): Only this phone's notifications; null for every phone.
        package (None | str): Only this app's notifications; null for every app.
        title_pattern (None | str): Case-insensitive regular expression the title must match.
        text_pattern (None | str): Case-insensitive regular expression the text must match.
        kinds (list[NotificationRuleKindsItem]):
        include_summaries (bool):
        cooldown_seconds (int):
        action (NotificationRuleAction): What the rule does, by `type`. Secrets are never returned.
        revision (int):
        created_by (str):
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    name: str
    enabled: bool
    device_id: None | str
    package: None | str
    title_pattern: None | str
    text_pattern: None | str
    kinds: list[NotificationRuleKindsItem]
    include_summaries: bool
    cooldown_seconds: int
    action: NotificationRuleAction
    revision: int
    created_by: str
    created_at: datetime.datetime
    updated_at: datetime.datetime
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        name = self.name

        enabled = self.enabled

        device_id: None | str
        device_id = self.device_id

        package: None | str
        package = self.package

        title_pattern: None | str
        title_pattern = self.title_pattern

        text_pattern: None | str
        text_pattern = self.text_pattern

        kinds = []
        for kinds_item_data in self.kinds:
            kinds_item = kinds_item_data.value
            kinds.append(kinds_item)

        include_summaries = self.include_summaries

        cooldown_seconds = self.cooldown_seconds

        action = self.action.to_dict()

        revision = self.revision

        created_by = self.created_by

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "name": name,
                "enabled": enabled,
                "deviceId": device_id,
                "package": package,
                "titlePattern": title_pattern,
                "textPattern": text_pattern,
                "kinds": kinds,
                "includeSummaries": include_summaries,
                "cooldownSeconds": cooldown_seconds,
                "action": action,
                "revision": revision,
                "createdBy": created_by,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.notification_rule_action import NotificationRuleAction  # noqa: PLC0415

        d = dict(src_dict)
        id = UUID(d.pop("id"))

        name = d.pop("name")

        enabled = d.pop("enabled")

        def _parse_device_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        device_id = _parse_device_id(d.pop("deviceId"))

        def _parse_package(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        package = _parse_package(d.pop("package"))

        def _parse_title_pattern(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        title_pattern = _parse_title_pattern(d.pop("titlePattern"))

        def _parse_text_pattern(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        text_pattern = _parse_text_pattern(d.pop("textPattern"))

        kinds = []
        _kinds = d.pop("kinds")
        for kinds_item_data in _kinds:
            kinds_item = NotificationRuleKindsItem(kinds_item_data)

            kinds.append(kinds_item)

        include_summaries = d.pop("includeSummaries")

        cooldown_seconds = d.pop("cooldownSeconds")

        action = NotificationRuleAction.from_dict(d.pop("action"))

        revision = d.pop("revision")

        created_by = d.pop("createdBy")

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        notification_rule = cls(
            id=id,
            name=name,
            enabled=enabled,
            device_id=device_id,
            package=package,
            title_pattern=title_pattern,
            text_pattern=text_pattern,
            kinds=kinds,
            include_summaries=include_summaries,
            cooldown_seconds=cooldown_seconds,
            action=action,
            revision=revision,
            created_by=created_by,
            created_at=created_at,
            updated_at=updated_at,
        )

        notification_rule.additional_properties = d
        return notification_rule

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
