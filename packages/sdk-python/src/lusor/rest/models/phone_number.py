from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.phone_number_country_type_1 import PhoneNumberCountryType1
from ..models.phone_number_country_type_2_type_1 import PhoneNumberCountryType2Type1
from ..models.phone_number_country_type_3_type_1 import PhoneNumberCountryType3Type1
from ..models.phone_number_number_type import PhoneNumberNumberType

T = TypeVar("T", bound="PhoneNumber")


@_attrs_define
class PhoneNumber:
    """
    Attributes:
        id (UUID):
        workspace_id (UUID):
        phone_number (str):
        country (None | PhoneNumberCountryType1 | PhoneNumberCountryType2Type1 | PhoneNumberCountryType3Type1): ISO
            country from the original purchase order; null for unknown legacy inventory.
        number_type (PhoneNumberNumberType):
        status (str):
        auto_renew (bool):
        expires_at (datetime.datetime | None):
        last_synced_at (datetime.datetime | None):
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
        paid_through (datetime.datetime | None): Paid customer coverage, independent of expiresAt; null for legacy
            inventory.
    """

    id: UUID
    workspace_id: UUID
    phone_number: str
    country: None | PhoneNumberCountryType1 | PhoneNumberCountryType2Type1 | PhoneNumberCountryType3Type1
    number_type: PhoneNumberNumberType
    status: str
    auto_renew: bool
    expires_at: datetime.datetime | None
    last_synced_at: datetime.datetime | None
    created_at: datetime.datetime
    updated_at: datetime.datetime
    paid_through: datetime.datetime | None
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        workspace_id = str(self.workspace_id)

        phone_number = self.phone_number

        country: None | str
        if isinstance(self.country, PhoneNumberCountryType1):
            country = self.country.value
        elif isinstance(self.country, PhoneNumberCountryType2Type1):
            country = self.country.value
        elif isinstance(self.country, PhoneNumberCountryType3Type1):
            country = self.country.value
        else:
            country = self.country

        number_type = self.number_type.value

        status = self.status

        auto_renew = self.auto_renew

        expires_at: None | str
        if isinstance(self.expires_at, datetime.datetime):
            expires_at = self.expires_at.isoformat()
        else:
            expires_at = self.expires_at

        last_synced_at: None | str
        if isinstance(self.last_synced_at, datetime.datetime):
            last_synced_at = self.last_synced_at.isoformat()
        else:
            last_synced_at = self.last_synced_at

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        paid_through: None | str
        if isinstance(self.paid_through, datetime.datetime):
            paid_through = self.paid_through.isoformat()
        else:
            paid_through = self.paid_through

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "workspaceId": workspace_id,
                "phoneNumber": phone_number,
                "country": country,
                "numberType": number_type,
                "status": status,
                "autoRenew": auto_renew,
                "expiresAt": expires_at,
                "lastSyncedAt": last_synced_at,
                "createdAt": created_at,
                "updatedAt": updated_at,
                "paidThrough": paid_through,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        workspace_id = UUID(d.pop("workspaceId"))

        phone_number = d.pop("phoneNumber")

        def _parse_country(
            data: object,
        ) -> None | PhoneNumberCountryType1 | PhoneNumberCountryType2Type1 | PhoneNumberCountryType3Type1:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                country_type_1 = PhoneNumberCountryType1(data)

                return country_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                country_type_2_type_1 = PhoneNumberCountryType2Type1(data)

                return country_type_2_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                country_type_3_type_1 = PhoneNumberCountryType3Type1(data)

                return country_type_3_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(
                None | PhoneNumberCountryType1 | PhoneNumberCountryType2Type1 | PhoneNumberCountryType3Type1, data
            )

        country = _parse_country(d.pop("country"))

        number_type = PhoneNumberNumberType(d.pop("numberType"))

        status = d.pop("status")

        auto_renew = d.pop("autoRenew")

        def _parse_expires_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                expires_at_type_0 = datetime.datetime.fromisoformat(data)

                return expires_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        expires_at = _parse_expires_at(d.pop("expiresAt"))

        def _parse_last_synced_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                last_synced_at_type_0 = datetime.datetime.fromisoformat(data)

                return last_synced_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        last_synced_at = _parse_last_synced_at(d.pop("lastSyncedAt"))

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        def _parse_paid_through(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                paid_through_type_0 = datetime.datetime.fromisoformat(data)

                return paid_through_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        paid_through = _parse_paid_through(d.pop("paidThrough"))

        phone_number = cls(
            id=id,
            workspace_id=workspace_id,
            phone_number=phone_number,
            country=country,
            number_type=number_type,
            status=status,
            auto_renew=auto_renew,
            expires_at=expires_at,
            last_synced_at=last_synced_at,
            created_at=created_at,
            updated_at=updated_at,
            paid_through=paid_through,
        )

        phone_number.additional_properties = d
        return phone_number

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
