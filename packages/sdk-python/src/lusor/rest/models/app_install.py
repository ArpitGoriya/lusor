from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.app_install_launch_status import AppInstallLaunchStatus
from ..models.app_install_status import AppInstallStatus
from ..types import UNSET, Unset

T = TypeVar("T", bound="AppInstall")


@_attrs_define
class AppInstall:
    """
    Attributes:
        id (UUID):
        device_id (str):
        workspace_id (UUID):
        package (str):
        version_code (str): The app version code, as a decimal string. On a Cloud iPhone, the App Store `trackId`.
        status (AppInstallStatus):
        error_class (None | str): Why it failed, as a code; null otherwise.
        launch_status (AppInstallLaunchStatus):
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
        version (None | str | Unset): Cloud iPhone only. The installed app version once `installed`.
        error_message (None | str | Unset): Cloud iPhone only. Why the install failed, in words; null otherwise.
    """

    id: UUID
    device_id: str
    workspace_id: UUID
    package: str
    version_code: str
    status: AppInstallStatus
    error_class: None | str
    launch_status: AppInstallLaunchStatus
    created_at: datetime.datetime
    updated_at: datetime.datetime
    version: None | str | Unset = UNSET
    error_message: None | str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        device_id = self.device_id

        workspace_id = str(self.workspace_id)

        package = self.package

        version_code = self.version_code

        status = self.status.value

        error_class: None | str
        error_class = self.error_class

        launch_status = self.launch_status.value

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        version: None | str | Unset
        if isinstance(self.version, Unset):
            version = UNSET
        else:
            version = self.version

        error_message: None | str | Unset
        if isinstance(self.error_message, Unset):
            error_message = UNSET
        else:
            error_message = self.error_message

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "device_id": device_id,
                "workspace_id": workspace_id,
                "package": package,
                "version_code": version_code,
                "status": status,
                "error_class": error_class,
                "launch_status": launch_status,
                "created_at": created_at,
                "updated_at": updated_at,
            }
        )
        if version is not UNSET:
            field_dict["version"] = version
        if error_message is not UNSET:
            field_dict["error_message"] = error_message

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        device_id = d.pop("device_id")

        workspace_id = UUID(d.pop("workspace_id"))

        package = d.pop("package")

        version_code = d.pop("version_code")

        status = AppInstallStatus(d.pop("status"))

        def _parse_error_class(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        error_class = _parse_error_class(d.pop("error_class"))

        launch_status = AppInstallLaunchStatus(d.pop("launch_status"))

        created_at = datetime.datetime.fromisoformat(d.pop("created_at"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updated_at"))

        def _parse_version(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        version = _parse_version(d.pop("version", UNSET))

        def _parse_error_message(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        error_message = _parse_error_message(d.pop("error_message", UNSET))

        app_install = cls(
            id=id,
            device_id=device_id,
            workspace_id=workspace_id,
            package=package,
            version_code=version_code,
            status=status,
            error_class=error_class,
            launch_status=launch_status,
            created_at=created_at,
            updated_at=updated_at,
            version=version,
            error_message=error_message,
        )

        app_install.additional_properties = d
        return app_install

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
