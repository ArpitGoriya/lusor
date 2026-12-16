from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.interact_status_status import InteractStatusStatus
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.interact_document import InteractDocument


T = TypeVar("T", bound="InteractStatus")


@_attrs_define
class InteractStatus:
    """
    Attributes:
        success (bool): False once the turn failed or was cancelled.
        status (InteractStatusStatus):
        output (None | str): A completed turn's answer as text. A task that ran with a
            `schema` answers that object as JSON text. When a `direct` turn
            fails on `stale_ref`, `output` carries the failed
            `DirectActionResult` JSON including the fresh `screen`.
        recording_url (str): The task's recording. On a task `POST /v1/interact` started, it
            also holds the task's turns.
        error (None | str): Why the turn failed, when it did. On a completed turn sent with
            `formats`, why the screen it ended on could not be read, when
            `data` is absent.
        data (InteractDocument | Unset): The document of the screen a completed turn ended on, in the shape a
            scrape answers. Present only when the turn was sent with `formats`.
            The screen is read once, as a scrape with `maxScreens: 1`.
        credits_used (int | Unset): Credits the task has been charged so far: the scrape or agent
            run that started it and every turn. A turn's charge is written
            when it ends.
    """

    success: bool
    status: InteractStatusStatus
    output: None | str
    recording_url: str
    error: None | str
    data: InteractDocument | Unset = UNSET
    credits_used: int | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        success = self.success

        status = self.status.value

        output: None | str
        output = self.output

        recording_url = self.recording_url

        error: None | str
        error = self.error

        data: dict[str, Any] | Unset = UNSET
        if not isinstance(self.data, Unset):
            data = self.data.to_dict()

        credits_used = self.credits_used

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "success": success,
                "status": status,
                "output": output,
                "recordingUrl": recording_url,
                "error": error,
            }
        )
        if data is not UNSET:
            field_dict["data"] = data
        if credits_used is not UNSET:
            field_dict["creditsUsed"] = credits_used

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.interact_document import InteractDocument  # noqa: PLC0415

        d = dict(src_dict)
        success = d.pop("success")

        status = InteractStatusStatus(d.pop("status"))

        def _parse_output(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        output = _parse_output(d.pop("output"))

        recording_url = d.pop("recordingUrl")

        def _parse_error(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        error = _parse_error(d.pop("error"))

        _data = d.pop("data", UNSET)
        data: InteractDocument | Unset
        if isinstance(_data, Unset):
            data = UNSET
        else:
            data = InteractDocument.from_dict(_data)

        credits_used = d.pop("creditsUsed", UNSET)

        interact_status = cls(
            success=success,
            status=status,
            output=output,
            recording_url=recording_url,
            error=error,
            data=data,
            credits_used=credits_used,
        )

        interact_status.additional_properties = d
        return interact_status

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
