from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.owned_static_ips_ips_item import OwnedStaticIpsIpsItem


T = TypeVar("T", bound="OwnedStaticIps")


@_attrs_define
class OwnedStaticIps:
    """
    Attributes:
        current (int | None): The `proxyId` this phone uses, or null.
        ips (list[OwnedStaticIpsIpsItem]):
    """

    current: int | None
    ips: list[OwnedStaticIpsIpsItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        current: int | None
        current = self.current

        ips = []
        for ips_item_data in self.ips:
            ips_item = ips_item_data.to_dict()
            ips.append(ips_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "current": current,
                "ips": ips,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.owned_static_ips_ips_item import OwnedStaticIpsIpsItem  # noqa: PLC0415

        d = dict(src_dict)

        def _parse_current(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        current = _parse_current(d.pop("current"))

        ips = []
        _ips = d.pop("ips")
        for ips_item_data in _ips:
            ips_item = OwnedStaticIpsIpsItem.from_dict(ips_item_data)

            ips.append(ips_item)

        owned_static_ips = cls(
            current=current,
            ips=ips,
        )

        owned_static_ips.additional_properties = d
        return owned_static_ips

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
