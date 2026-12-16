from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.session_artifacts_ui_states_item_data_type_0 import SessionArtifactsUiStatesItemDataType0


T = TypeVar("T", bound="SessionArtifactsUiStatesItem")


@_attrs_define
class SessionArtifactsUiStatesItem:
    """
    Attributes:
        id (str):
        type_ (str):
        timestamp (datetime.datetime):
        data (None | SessionArtifactsUiStatesItemDataType0 | Unset):
        step_index (int | None | Unset):
    """

    id: str
    type_: str
    timestamp: datetime.datetime
    data: None | SessionArtifactsUiStatesItemDataType0 | Unset = UNSET
    step_index: int | None | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.session_artifacts_ui_states_item_data_type_0 import SessionArtifactsUiStatesItemDataType0  # noqa: PLC0415

        id = self.id

        type_ = self.type_

        timestamp = self.timestamp.isoformat()

        data: dict[str, Any] | None | Unset
        if isinstance(self.data, Unset):
            data = UNSET
        elif isinstance(self.data, SessionArtifactsUiStatesItemDataType0):
            data = self.data.to_dict()
        else:
            data = self.data

        step_index: int | None | Unset
        if isinstance(self.step_index, Unset):
            step_index = UNSET
        else:
            step_index = self.step_index

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "type": type_,
                "timestamp": timestamp,
            }
        )
        if data is not UNSET:
            field_dict["data"] = data
        if step_index is not UNSET:
            field_dict["stepIndex"] = step_index

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.session_artifacts_ui_states_item_data_type_0 import SessionArtifactsUiStatesItemDataType0  # noqa: PLC0415

        d = dict(src_dict)
        id = d.pop("id")

        type_ = d.pop("type")

        timestamp = datetime.datetime.fromisoformat(d.pop("timestamp"))

        def _parse_data(data: object) -> None | SessionArtifactsUiStatesItemDataType0 | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                data_type_0 = SessionArtifactsUiStatesItemDataType0.from_dict(data)

                return data_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | SessionArtifactsUiStatesItemDataType0 | Unset, data)

        data = _parse_data(d.pop("data", UNSET))

        def _parse_step_index(data: object) -> int | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(int | None | Unset, data)

        step_index = _parse_step_index(d.pop("stepIndex", UNSET))

        session_artifacts_ui_states_item = cls(
            id=id,
            type_=type_,
            timestamp=timestamp,
            data=data,
            step_index=step_index,
        )

        session_artifacts_ui_states_item.additional_properties = d
        return session_artifacts_ui_states_item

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
