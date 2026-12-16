from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.scrape_json_format_type import ScrapeJsonFormatType

if TYPE_CHECKING:
    from ..models.scrape_json_format_schema import ScrapeJsonFormatSchema


T = TypeVar("T", bound="ScrapeJsonFormat")


@_attrs_define
class ScrapeJsonFormat:
    """Fields to read off the screen. Every leaf of the schema is a plain
    value (string, number, integer or boolean), at the top level or inside
    nested objects and arrays, each read and checked against what the
    screen shows. An array's items are the page's rows: one per row with
    something read, in order and each row once, at most its `maxItems`,
    each checked against its own row. An array's item holds no array.
    Objects and arrays nest at most 4 deep below the top-level properties,
    and one schema asks for at most 100 values, counting every scalar
    field in an array's item schema once. Past these bounds, or with a
    leaf of another type, the request is a `400 unsupported_schema`.

        Attributes:
            type_ (ScrapeJsonFormatType):
            schema (ScrapeJsonFormatSchema):
    """

    type_: ScrapeJsonFormatType
    schema: ScrapeJsonFormatSchema
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_.value

        schema = self.schema.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "type": type_,
                "schema": schema,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.scrape_json_format_schema import ScrapeJsonFormatSchema  # noqa: PLC0415

        d = dict(src_dict)
        type_ = ScrapeJsonFormatType(d.pop("type"))

        schema = ScrapeJsonFormatSchema.from_dict(d.pop("schema"))

        scrape_json_format = cls(
            type_=type_,
            schema=schema,
        )

        scrape_json_format.additional_properties = d
        return scrape_json_format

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
