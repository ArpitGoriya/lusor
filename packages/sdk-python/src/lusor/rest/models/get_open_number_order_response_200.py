from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.number_order import NumberOrder


T = TypeVar("T", bound="GetOpenNumberOrderResponse200")


@_attrs_define
class GetOpenNumberOrderResponse200:
    """
    Attributes:
        data (None | NumberOrder):
    """

    data: None | NumberOrder
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.number_order import NumberOrder  # noqa: PLC0415

        data: dict[str, Any] | None
        if isinstance(self.data, NumberOrder):
            data = self.data.to_dict()
        else:
            data = self.data

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "data": data,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.number_order import NumberOrder  # noqa: PLC0415

        d = dict(src_dict)

        def _parse_data(data: object) -> None | NumberOrder:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                data_type_0 = NumberOrder.from_dict(data)

                return data_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | NumberOrder, data)

        data = _parse_data(d.pop("data"))

        get_open_number_order_response_200 = cls(
            data=data,
        )

        get_open_number_order_response_200.additional_properties = d
        return get_open_number_order_response_200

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
