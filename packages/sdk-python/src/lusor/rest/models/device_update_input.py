from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

from ..models.device_driver import DeviceDriver
from ..models.device_iphone_route_kind import DeviceIphoneRouteKind
from ..types import UNSET, Unset

T = TypeVar("T", bound="DeviceUpdateInput")


@_attrs_define
class DeviceUpdateInput:
    """At least one of `workspaceId`, `name`, `paused`, `driver` or `disabledRoutes`.

    Attributes:
        workspace_id (UUID | Unset): Move the phone to this workspace (not with an API key).
        name (str | Unset): The phone's new name; it can't look like a device id.
        paused (bool | Unset): `true` pauses the phone on every route; `false` resumes it.
        driver (DeviceDriver | Unset): The route Lusor drives the phone through. `auto` takes the first
            connected route whose `attention` is not `paused` or `disabled`, in
            the order `lusor_link`, `mac`, `linux_cli`, `webusb`. Any other value
            pins the phone to that route: while it is not connected or is in
            `disabledRoutes`, tasks fail with `device_route_unavailable`. Only an
            iPhone takes a value other than `auto`.
        disabled_routes (list[DeviceIphoneRouteKind] | Unset): The iPhone connections to switch off. It replaces the
            whole set; `[]` switches every connection back on. A phone that is not an iPhone can't send it.
    """

    workspace_id: UUID | Unset = UNSET
    name: str | Unset = UNSET
    paused: bool | Unset = UNSET
    driver: DeviceDriver | Unset = UNSET
    disabled_routes: list[DeviceIphoneRouteKind] | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        workspace_id: str | Unset = UNSET
        if not isinstance(self.workspace_id, Unset):
            workspace_id = str(self.workspace_id)

        name = self.name

        paused = self.paused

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

        field_dict.update({})
        if workspace_id is not UNSET:
            field_dict["workspaceId"] = workspace_id
        if name is not UNSET:
            field_dict["name"] = name
        if paused is not UNSET:
            field_dict["paused"] = paused
        if driver is not UNSET:
            field_dict["driver"] = driver
        if disabled_routes is not UNSET:
            field_dict["disabledRoutes"] = disabled_routes

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        _workspace_id = d.pop("workspaceId", UNSET)
        workspace_id: UUID | Unset
        if isinstance(_workspace_id, Unset):
            workspace_id = UNSET
        else:
            workspace_id = UUID(_workspace_id)

        name = d.pop("name", UNSET)

        paused = d.pop("paused", UNSET)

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

        device_update_input = cls(
            workspace_id=workspace_id,
            name=name,
            paused=paused,
            driver=driver,
            disabled_routes=disabled_routes,
        )

        return device_update_input
