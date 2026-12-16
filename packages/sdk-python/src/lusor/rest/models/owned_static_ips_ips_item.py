from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.owned_static_ips_ips_item_phones_item import OwnedStaticIpsIpsItemPhonesItem


T = TypeVar("T", bound="OwnedStaticIpsIpsItem")


@_attrs_define
class OwnedStaticIpsIpsItem:
    """
    Attributes:
        proxy_id (int):
        id (str): `pip_<proxyId>`, for `DELETE /internet/persistent-ips/{id}`.
        ip_address (None | str):
        country (None | str):
        expires_at (None | str):
        renews (bool): False when it runs out its paid term and is not renewed.
        current (bool): This phone uses it.
        phones (list[OwnedStaticIpsIpsItemPhonesItem]):
    """

    proxy_id: int
    id: str
    ip_address: None | str
    country: None | str
    expires_at: None | str
    renews: bool
    current: bool
    phones: list[OwnedStaticIpsIpsItemPhonesItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        proxy_id = self.proxy_id

        id = self.id

        ip_address: None | str
        ip_address = self.ip_address

        country: None | str
        country = self.country

        expires_at: None | str
        expires_at = self.expires_at

        renews = self.renews

        current = self.current

        phones = []
        for phones_item_data in self.phones:
            phones_item = phones_item_data.to_dict()
            phones.append(phones_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "proxyId": proxy_id,
                "id": id,
                "ipAddress": ip_address,
                "country": country,
                "expiresAt": expires_at,
                "renews": renews,
                "current": current,
                "phones": phones,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.owned_static_ips_ips_item_phones_item import OwnedStaticIpsIpsItemPhonesItem  # noqa: PLC0415

        d = dict(src_dict)
        proxy_id = d.pop("proxyId")

        id = d.pop("id")

        def _parse_ip_address(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        ip_address = _parse_ip_address(d.pop("ipAddress"))

        def _parse_country(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        country = _parse_country(d.pop("country"))

        def _parse_expires_at(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        expires_at = _parse_expires_at(d.pop("expiresAt"))

        renews = d.pop("renews")

        current = d.pop("current")

        phones = []
        _phones = d.pop("phones")
        for phones_item_data in _phones:
            phones_item = OwnedStaticIpsIpsItemPhonesItem.from_dict(phones_item_data)

            phones.append(phones_item)

        owned_static_ips_ips_item = cls(
            proxy_id=proxy_id,
            id=id,
            ip_address=ip_address,
            country=country,
            expires_at=expires_at,
            renews=renews,
            current=current,
            phones=phones,
        )

        owned_static_ips_ips_item.additional_properties = d
        return owned_static_ips_ips_item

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
