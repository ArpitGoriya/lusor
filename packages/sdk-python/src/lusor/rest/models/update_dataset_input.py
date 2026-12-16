from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.dataset_output import DatasetOutput


T = TypeVar("T", bound="UpdateDatasetInput")


@_attrs_define
class UpdateDatasetInput:
    """
    Attributes:
        name (str | Unset):
        output (DatasetOutput | Unset):
    """

    name: str | Unset = UNSET
    output: DatasetOutput | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        name = self.name

        output: dict[str, Any] | Unset = UNSET
        if not isinstance(self.output, Unset):
            output = self.output.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update({})
        if name is not UNSET:
            field_dict["name"] = name
        if output is not UNSET:
            field_dict["output"] = output

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.dataset_output import DatasetOutput  # noqa: PLC0415

        d = dict(src_dict)
        name = d.pop("name", UNSET)

        _output = d.pop("output", UNSET)
        output: DatasetOutput | Unset
        if isinstance(_output, Unset):
            output = UNSET
        else:
            output = DatasetOutput.from_dict(_output)

        update_dataset_input = cls(
            name=name,
            output=output,
        )

        update_dataset_input.additional_properties = d
        return update_dataset_input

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
