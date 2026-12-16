from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="AppStoreInstallInput")


@_attrs_define
class AppStoreInstallInput:
    """
    Attributes:
        packages (list[str]): Catalog package names to install from the App Store.
        agent_id (UUID | Unset): The agent that runs the install.
    """

    packages: list[str]
    agent_id: UUID | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        packages = self.packages

        agent_id: str | Unset = UNSET
        if not isinstance(self.agent_id, Unset):
            agent_id = str(self.agent_id)

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "packages": packages,
            }
        )
        if agent_id is not UNSET:
            field_dict["agentId"] = agent_id

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        packages = cast(list[str], d.pop("packages"))

        _agent_id = d.pop("agentId", UNSET)
        agent_id: UUID | Unset
        if isinstance(_agent_id, Unset):
            agent_id = UNSET
        else:
            agent_id = UUID(_agent_id)

        app_store_install_input = cls(
            packages=packages,
            agent_id=agent_id,
        )

        return app_store_install_input
