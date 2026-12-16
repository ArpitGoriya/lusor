from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.app_store_install_response_data_recording_state import AppStoreInstallResponseDataRecordingState


T = TypeVar("T", bound="AppStoreInstallResponseData")


@_attrs_define
class AppStoreInstallResponseData:
    """
    Attributes:
        id (UUID):
        session_id (str):
        status (str):
        queued (bool):
        needs_device (bool):
        device_id (None | str):
        recording (bool):
        agent_id (UUID): The agent running the install.
        recording_state (AppStoreInstallResponseDataRecordingState | Unset):
        invocation_id (str | Unset):
    """

    id: UUID
    session_id: str
    status: str
    queued: bool
    needs_device: bool
    device_id: None | str
    recording: bool
    agent_id: UUID
    recording_state: AppStoreInstallResponseDataRecordingState | Unset = UNSET
    invocation_id: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        session_id = self.session_id

        status = self.status

        queued = self.queued

        needs_device = self.needs_device

        device_id: None | str
        device_id = self.device_id

        recording = self.recording

        agent_id = str(self.agent_id)

        recording_state: dict[str, Any] | Unset = UNSET
        if not isinstance(self.recording_state, Unset):
            recording_state = self.recording_state.to_dict()

        invocation_id = self.invocation_id

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "id": id,
                "sessionId": session_id,
                "status": status,
                "queued": queued,
                "needsDevice": needs_device,
                "deviceId": device_id,
                "recording": recording,
                "agentId": agent_id,
            }
        )
        if recording_state is not UNSET:
            field_dict["recordingState"] = recording_state
        if invocation_id is not UNSET:
            field_dict["invocationId"] = invocation_id

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.app_store_install_response_data_recording_state import AppStoreInstallResponseDataRecordingState  # noqa: PLC0415

        d = dict(src_dict)
        id = UUID(d.pop("id"))

        session_id = d.pop("sessionId")

        status = d.pop("status")

        queued = d.pop("queued")

        needs_device = d.pop("needsDevice")

        def _parse_device_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        device_id = _parse_device_id(d.pop("deviceId"))

        recording = d.pop("recording")

        agent_id = UUID(d.pop("agentId"))

        _recording_state = d.pop("recordingState", UNSET)
        recording_state: AppStoreInstallResponseDataRecordingState | Unset
        if isinstance(_recording_state, Unset):
            recording_state = UNSET
        else:
            recording_state = AppStoreInstallResponseDataRecordingState.from_dict(_recording_state)

        invocation_id = d.pop("invocationId", UNSET)

        app_store_install_response_data = cls(
            id=id,
            session_id=session_id,
            status=status,
            queued=queued,
            needs_device=needs_device,
            device_id=device_id,
            recording=recording,
            agent_id=agent_id,
            recording_state=recording_state,
            invocation_id=invocation_id,
        )

        app_store_install_response_data.additional_properties = d
        return app_store_install_response_data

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
