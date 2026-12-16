from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

T = TypeVar("T", bound="NotificationFeedItemFiringsItem")


@_attrs_define
class NotificationFeedItemFiringsItem:
    """
    Attributes:
        id (str):
        rule_id (None | str): Null once the rule is deleted.
        rule_name (None | str):
        outcome (str):
        session_id (None | str): The run the rule started, if any.
        detail (None | str):
    """

    id: str
    rule_id: None | str
    rule_name: None | str
    outcome: str
    session_id: None | str
    detail: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        rule_id: None | str
        rule_id = self.rule_id

        rule_name: None | str
        rule_name = self.rule_name

        outcome = self.outcome

        session_id: None | str
        session_id = self.session_id

        detail: None | str
        detail = self.detail

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "ruleId": rule_id,
                "ruleName": rule_name,
                "outcome": outcome,
                "sessionId": session_id,
                "detail": detail,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = d.pop("id")

        def _parse_rule_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        rule_id = _parse_rule_id(d.pop("ruleId"))

        def _parse_rule_name(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        rule_name = _parse_rule_name(d.pop("ruleName"))

        outcome = d.pop("outcome")

        def _parse_session_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        session_id = _parse_session_id(d.pop("sessionId"))

        def _parse_detail(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        detail = _parse_detail(d.pop("detail"))

        notification_feed_item_firings_item = cls(
            id=id,
            rule_id=rule_id,
            rule_name=rule_name,
            outcome=outcome,
            session_id=session_id,
            detail=detail,
        )

        notification_feed_item_firings_item.additional_properties = d
        return notification_feed_item_firings_item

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
