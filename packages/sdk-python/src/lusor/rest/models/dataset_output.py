from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.dataset_column import DatasetColumn
    from ..models.dataset_output_rows_item import DatasetOutputRowsItem


T = TypeVar("T", bound="DatasetOutput")


@_attrs_define
class DatasetOutput:
    """
    Attributes:
        schema (list[DatasetColumn | str]): Column list. Entries are typed `{ name, type }` objects; bare strings are
            the older untyped form. The server infers a type for every untyped entry on any write that carries `output`
            (promote, cell edit, type override), so such a write migrates an untyped schema to typed form. A name-only
            update is metadata-only and deliberately leaves `output` untouched — rewriting it from the row snapshot read
            earlier in the request would revert a concurrent cell edit. Readers must therefore accept both forms.
        rows (list[DatasetOutputRowsItem]):
    """

    schema: list[DatasetColumn | str]
    rows: list[DatasetOutputRowsItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.dataset_column import DatasetColumn  # noqa: PLC0415

        schema = []
        for schema_item_data in self.schema:
            schema_item: dict[str, Any] | str
            if isinstance(schema_item_data, DatasetColumn):
                schema_item = schema_item_data.to_dict()
            else:
                schema_item = schema_item_data
            schema.append(schema_item)

        rows = []
        for rows_item_data in self.rows:
            rows_item = rows_item_data.to_dict()
            rows.append(rows_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "schema": schema,
                "rows": rows,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.dataset_column import DatasetColumn  # noqa: PLC0415
        from ..models.dataset_output_rows_item import DatasetOutputRowsItem  # noqa: PLC0415

        d = dict(src_dict)
        schema = []
        _schema = d.pop("schema")
        for schema_item_data in _schema:

            def _parse_schema_item(data: object) -> DatasetColumn | str:
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    schema_item_type_1 = DatasetColumn.from_dict(data)

                    return schema_item_type_1
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                return cast(DatasetColumn | str, data)

            schema_item = _parse_schema_item(schema_item_data)

            schema.append(schema_item)

        rows = []
        _rows = d.pop("rows")
        for rows_item_data in _rows:
            rows_item = DatasetOutputRowsItem.from_dict(rows_item_data)

            rows.append(rows_item)

        dataset_output = cls(
            schema=schema,
            rows=rows,
        )

        dataset_output.additional_properties = d
        return dataset_output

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
