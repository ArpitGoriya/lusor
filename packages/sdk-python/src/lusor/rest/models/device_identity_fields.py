from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="DeviceIdentityFields")


@_attrs_define
class DeviceIdentityFields:
    """At least one field. Text fields are 1-64 letters, digits, spaces or `. _ + -`.

    Attributes:
        brand (str | Unset):  Example: google.
        manufacturer (str | Unset):  Example: Google.
        model (str | Unset):  Example: Pixel 8.
        device (str | Unset): Device codename (`ro.product.device`). Example: shiba.
        name (str | Unset): Product name (`ro.product.name`). Example: shiba.
        fingerprint (str | Unset): Build fingerprint: `brand/name/device:release/id/incremental:type/tags`.
        android_id (str | Unset): The Android ID, 16 hex digits.
    """

    brand: str | Unset = UNSET
    manufacturer: str | Unset = UNSET
    model: str | Unset = UNSET
    device: str | Unset = UNSET
    name: str | Unset = UNSET
    fingerprint: str | Unset = UNSET
    android_id: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        brand = self.brand

        manufacturer = self.manufacturer

        model = self.model

        device = self.device

        name = self.name

        fingerprint = self.fingerprint

        android_id = self.android_id

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if brand is not UNSET:
            field_dict["brand"] = brand
        if manufacturer is not UNSET:
            field_dict["manufacturer"] = manufacturer
        if model is not UNSET:
            field_dict["model"] = model
        if device is not UNSET:
            field_dict["device"] = device
        if name is not UNSET:
            field_dict["name"] = name
        if fingerprint is not UNSET:
            field_dict["fingerprint"] = fingerprint
        if android_id is not UNSET:
            field_dict["androidId"] = android_id

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        brand = d.pop("brand", UNSET)

        manufacturer = d.pop("manufacturer", UNSET)

        model = d.pop("model", UNSET)

        device = d.pop("device", UNSET)

        name = d.pop("name", UNSET)

        fingerprint = d.pop("fingerprint", UNSET)

        android_id = d.pop("androidId", UNSET)

        device_identity_fields = cls(
            brand=brand,
            manufacturer=manufacturer,
            model=model,
            device=device,
            name=name,
            fingerprint=fingerprint,
            android_id=android_id,
        )

        return device_identity_fields
