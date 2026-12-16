from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.workspace_file import WorkspaceFile


T = TypeVar("T", bound="WorkspaceFileDownload")


@_attrs_define
class WorkspaceFileDownload:
    """
    Attributes:
        url (str): Presigned GET link to the file's bytes. A bearer link; do not share it.
        expires_at (int): Unix seconds when the link stops working (5 minutes after issue).
        file (WorkspaceFile):
    """

    url: str
    expires_at: int
    file: WorkspaceFile
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        url = self.url

        expires_at = self.expires_at

        file = self.file.to_dict()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "url": url,
                "expiresAt": expires_at,
                "file": file,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.workspace_file import WorkspaceFile  # noqa: PLC0415

        d = dict(src_dict)
        url = d.pop("url")

        expires_at = d.pop("expiresAt")

        file = WorkspaceFile.from_dict(d.pop("file"))

        workspace_file_download = cls(
            url=url,
            expires_at=expires_at,
            file=file,
        )

        workspace_file_download.additional_properties = d
        return workspace_file_download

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
