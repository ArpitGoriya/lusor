from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.run_source_app_id import RunSourceAppId
from ..models.run_source_kind_type_1 import RunSourceKindType1
from ..models.run_source_kind_type_2_type_1 import RunSourceKindType2Type1
from ..models.run_source_kind_type_3_type_1 import RunSourceKindType3Type1

T = TypeVar("T", bound="RunSource")


@_attrs_define
class RunSource:
    """What started this run. `kind` is null for a run from before sources were recorded; `label` is the connected app's or
    API key's name.

        Attributes:
            thread_id (None | str): The outside-app thread this run belongs to (`app:<appId>`, `key:<base64url key id>` or
                `app:other`); null for dashboard, routine and system runs and for any run of an agent.
            kind (None | RunSourceKindType1 | RunSourceKindType2Type1 | RunSourceKindType3Type1):
            label (None | str):
            app_id (RunSourceAppId):
            key_id (None | str):
    """

    thread_id: None | str
    kind: None | RunSourceKindType1 | RunSourceKindType2Type1 | RunSourceKindType3Type1
    label: None | str
    app_id: RunSourceAppId
    key_id: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        thread_id: None | str
        thread_id = self.thread_id

        kind: None | str
        if isinstance(self.kind, RunSourceKindType1):
            kind = self.kind.value
        elif isinstance(self.kind, RunSourceKindType2Type1):
            kind = self.kind.value
        elif isinstance(self.kind, RunSourceKindType3Type1):
            kind = self.kind.value
        else:
            kind = self.kind

        label: None | str
        label = self.label

        app_id = self.app_id.value

        key_id: None | str
        key_id = self.key_id

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "threadId": thread_id,
                "kind": kind,
                "label": label,
                "appId": app_id,
                "keyId": key_id,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)

        def _parse_thread_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        thread_id = _parse_thread_id(d.pop("threadId"))

        def _parse_kind(data: object) -> None | RunSourceKindType1 | RunSourceKindType2Type1 | RunSourceKindType3Type1:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                kind_type_1 = RunSourceKindType1(data)

                return kind_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                kind_type_2_type_1 = RunSourceKindType2Type1(data)

                return kind_type_2_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                kind_type_3_type_1 = RunSourceKindType3Type1(data)

                return kind_type_3_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | RunSourceKindType1 | RunSourceKindType2Type1 | RunSourceKindType3Type1, data)

        kind = _parse_kind(d.pop("kind"))

        def _parse_label(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        label = _parse_label(d.pop("label"))

        app_id = RunSourceAppId(d.pop("appId"))

        def _parse_key_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        key_id = _parse_key_id(d.pop("keyId"))

        run_source = cls(
            thread_id=thread_id,
            kind=kind,
            label=label,
            app_id=app_id,
            key_id=key_id,
        )

        run_source.additional_properties = d
        return run_source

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
