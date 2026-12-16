from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.dataset_source import DatasetSource

if TYPE_CHECKING:
    from ..models.dataset_output import DatasetOutput


T = TypeVar("T", bound="Dataset")


@_attrs_define
class Dataset:
    """
    Attributes:
        id (UUID):
        tenant_id (UUID):
        session_id (str):
        run_id (str):
        name (str):
        output (DatasetOutput):
        row_count (int):
        source (DatasetSource):
        created_at (datetime.datetime):
    """

    id: UUID
    tenant_id: UUID
    session_id: str
    run_id: str
    name: str
    output: DatasetOutput
    row_count: int
    source: DatasetSource
    created_at: datetime.datetime
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        tenant_id = str(self.tenant_id)

        session_id = self.session_id

        run_id = self.run_id

        name = self.name

        output = self.output.to_dict()

        row_count = self.row_count

        source = self.source.value

        created_at = self.created_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "tenant_id": tenant_id,
                "session_id": session_id,
                "run_id": run_id,
                "name": name,
                "output": output,
                "row_count": row_count,
                "source": source,
                "created_at": created_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.dataset_output import DatasetOutput  # noqa: PLC0415

        d = dict(src_dict)
        id = UUID(d.pop("id"))

        tenant_id = UUID(d.pop("tenant_id"))

        session_id = d.pop("session_id")

        run_id = d.pop("run_id")

        name = d.pop("name")

        output = DatasetOutput.from_dict(d.pop("output"))

        row_count = d.pop("row_count")

        source = DatasetSource(d.pop("source"))

        created_at = datetime.datetime.fromisoformat(d.pop("created_at"))

        dataset = cls(
            id=id,
            tenant_id=tenant_id,
            session_id=session_id,
            run_id=run_id,
            name=name,
            output=output,
            row_count=row_count,
            source=source,
            created_at=created_at,
        )

        dataset.additional_properties = d
        return dataset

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
