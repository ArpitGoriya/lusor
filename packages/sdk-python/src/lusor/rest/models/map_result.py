from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.map_link import MapLink
    from ..models.map_result_coverage import MapResultCoverage


T = TypeVar("T", bound="MapResult")


@_attrs_define
class MapResult:
    """
    Attributes:
        success (bool):
        links (list[MapLink]): The known screens, the app's first screen first.
        coverage (MapResultCoverage): Where the links came from. A map is never complete.
        checked_at (datetime.datetime | None): When a run of this workspace last read one of the app's mapped
            screens; null when nothing of the app is recorded.
        message (str | Unset): Why `links` is empty. For an app no run has passed through, run
            `scrape` or `agent` on it first.
    """

    success: bool
    links: list[MapLink]
    coverage: MapResultCoverage
    checked_at: datetime.datetime | None
    message: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        success = self.success

        links = []
        for links_item_data in self.links:
            links_item = links_item_data.to_dict()
            links.append(links_item)

        coverage = self.coverage.to_dict()

        checked_at: None | str
        if isinstance(self.checked_at, datetime.datetime):
            checked_at = self.checked_at.isoformat()
        else:
            checked_at = self.checked_at

        message = self.message

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "success": success,
                "links": links,
                "coverage": coverage,
                "checkedAt": checked_at,
            }
        )
        if message is not UNSET:
            field_dict["message"] = message

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.map_link import MapLink  # noqa: PLC0415
        from ..models.map_result_coverage import MapResultCoverage  # noqa: PLC0415

        d = dict(src_dict)
        success = d.pop("success")

        links = []
        _links = d.pop("links")
        for links_item_data in _links:
            links_item = MapLink.from_dict(links_item_data)

            links.append(links_item)

        coverage = MapResultCoverage.from_dict(d.pop("coverage"))

        def _parse_checked_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                checked_at_type_0 = datetime.datetime.fromisoformat(data)

                return checked_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        checked_at = _parse_checked_at(d.pop("checkedAt"))

        message = d.pop("message", UNSET)

        map_result = cls(
            success=success,
            links=links,
            coverage=coverage,
            checked_at=checked_at,
            message=message,
        )

        map_result.additional_properties = d
        return map_result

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
