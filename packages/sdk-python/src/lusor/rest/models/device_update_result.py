from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.device_driver import DeviceDriver
from ..models.device_iphone_route_kind import DeviceIphoneRouteKind
from ..types import UNSET, Unset

T = TypeVar("T", bound="DeviceUpdateResult")


@_attrs_define
class DeviceUpdateResult:
    """
    Attributes:
        device_id (str):
        source_workspace_id (str | Unset): Present after a move.
        workspace_id (str | Unset): Present after a move.
        name (str | Unset): Present after a rename.
        paused (bool | Unset): Present after a pause, driver or connection change.
        paused_at (datetime.datetime | None | Unset): Present after a pause, driver or connection change; null while the
            phone is not paused.
        driver (DeviceDriver | Unset): The route Lusor drives the phone through. `auto` takes the first
            connected route whose `attention` is not `paused` or `disabled`, in
            the order `lusor_link`, `mac`, `linux_cli`, `webusb`. Any other value
            pins the phone to that route: while it is not connected or is in
            `disabledRoutes`, tasks fail with `device_route_unavailable`. Only an
            iPhone takes a value other than `auto`.
        disabled_routes (list[DeviceIphoneRouteKind] | Unset): Present after a pause, driver or connection change.
    """

    device_id: str
    source_workspace_id: str | Unset = UNSET
    workspace_id: str | Unset = UNSET
    name: str | Unset = UNSET
    paused: bool | Unset = UNSET
    paused_at: datetime.datetime | None | Unset = UNSET
    driver: DeviceDriver | Unset = UNSET
    disabled_routes: list[DeviceIphoneRouteKind] | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        device_id = self.device_id

        source_workspace_id = self.source_workspace_id

        workspace_id = self.workspace_id

        name = self.name

        paused = self.paused

        paused_at: None | str | Unset
        if isinstance(self.paused_at, Unset):
            paused_at = UNSET
        elif isinstance(self.paused_at, datetime.datetime):
            paused_at = self.paused_at.isoformat()
        else:
            paused_at = self.paused_at

        driver: str | Unset = UNSET
        if not isinstance(self.driver, Unset):
            driver = self.driver.value

        disabled_routes: list[str] | Unset = UNSET
        if not isinstance(self.disabled_routes, Unset):
            disabled_routes = []
            for disabled_routes_item_data in self.disabled_routes:
                disabled_routes_item = disabled_routes_item_data.value
                disabled_routes.append(disabled_routes_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "deviceId": device_id,
            }
        )
        if source_workspace_id is not UNSET:
            field_dict["sourceWorkspaceId"] = source_workspace_id
        if workspace_id is not UNSET:
            field_dict["workspaceId"] = workspace_id
        if name is not UNSET:
            field_dict["name"] = name
        if paused is not UNSET:
            field_dict["paused"] = paused
        if paused_at is not UNSET:
            field_dict["pausedAt"] = paused_at
        if driver is not UNSET:
            field_dict["driver"] = driver
        if disabled_routes is not UNSET:
            field_dict["disabledRoutes"] = disabled_routes

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        device_id = d.pop("deviceId")

        source_workspace_id = d.pop("sourceWorkspaceId", UNSET)

        workspace_id = d.pop("workspaceId", UNSET)

        name = d.pop("name", UNSET)

        paused = d.pop("paused", UNSET)

        def _parse_paused_at(data: object) -> datetime.datetime | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                paused_at_type_0 = datetime.datetime.fromisoformat(data)

                return paused_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None | Unset, data)

        paused_at = _parse_paused_at(d.pop("pausedAt", UNSET))

        _driver = d.pop("driver", UNSET)
        driver: DeviceDriver | Unset
        if isinstance(_driver, Unset):
            driver = UNSET
        else:
            driver = DeviceDriver(_driver)

        _disabled_routes = d.pop("disabledRoutes", UNSET)
        disabled_routes: list[DeviceIphoneRouteKind] | Unset = UNSET
        if _disabled_routes is not UNSET:
            disabled_routes = []
            for disabled_routes_item_data in _disabled_routes:
                disabled_routes_item = DeviceIphoneRouteKind(disabled_routes_item_data)

                disabled_routes.append(disabled_routes_item)

        device_update_result = cls(
            device_id=device_id,
            source_workspace_id=source_workspace_id,
            workspace_id=workspace_id,
            name=name,
            paused=paused,
            paused_at=paused_at,
            driver=driver,
            disabled_routes=disabled_routes,
        )

        device_update_result.additional_properties = d
        return device_update_result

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
