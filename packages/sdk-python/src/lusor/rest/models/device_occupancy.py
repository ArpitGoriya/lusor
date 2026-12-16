from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.device_occupancy_active_type_0 import DeviceOccupancyActiveType0
    from ..models.device_occupancy_assigned_item import DeviceOccupancyAssignedItem
    from ..models.device_occupancy_queue_item import DeviceOccupancyQueueItem


T = TypeVar("T", bound="DeviceOccupancy")


@_attrs_define
class DeviceOccupancy:
    """
    Attributes:
        active (DeviceOccupancyActiveType0 | None): The run holding the phone; null when it is idle.
        queue (list[DeviceOccupancyQueueItem]): Agent turns waiting for the phone, oldest first.
        assigned (list[DeviceOccupancyAssignedItem]): Agents attached to the phone.
    """

    active: DeviceOccupancyActiveType0 | None
    queue: list[DeviceOccupancyQueueItem]
    assigned: list[DeviceOccupancyAssignedItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.device_occupancy_active_type_0 import DeviceOccupancyActiveType0  # noqa: PLC0415

        active: dict[str, Any] | None
        if isinstance(self.active, DeviceOccupancyActiveType0):
            active = self.active.to_dict()
        else:
            active = self.active

        queue = []
        for queue_item_data in self.queue:
            queue_item = queue_item_data.to_dict()
            queue.append(queue_item)

        assigned = []
        for assigned_item_data in self.assigned:
            assigned_item = assigned_item_data.to_dict()
            assigned.append(assigned_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "active": active,
                "queue": queue,
                "assigned": assigned,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.device_occupancy_active_type_0 import DeviceOccupancyActiveType0  # noqa: PLC0415
        from ..models.device_occupancy_assigned_item import DeviceOccupancyAssignedItem  # noqa: PLC0415
        from ..models.device_occupancy_queue_item import DeviceOccupancyQueueItem  # noqa: PLC0415

        d = dict(src_dict)

        def _parse_active(data: object) -> DeviceOccupancyActiveType0 | None:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                active_type_0 = DeviceOccupancyActiveType0.from_dict(data)

                return active_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(DeviceOccupancyActiveType0 | None, data)

        active = _parse_active(d.pop("active"))

        queue = []
        _queue = d.pop("queue")
        for queue_item_data in _queue:
            queue_item = DeviceOccupancyQueueItem.from_dict(queue_item_data)

            queue.append(queue_item)

        assigned = []
        _assigned = d.pop("assigned")
        for assigned_item_data in _assigned:
            assigned_item = DeviceOccupancyAssignedItem.from_dict(assigned_item_data)

            assigned.append(assigned_item)

        device_occupancy = cls(
            active=active,
            queue=queue,
            assigned=assigned,
        )

        device_occupancy.additional_properties = d
        return device_occupancy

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
