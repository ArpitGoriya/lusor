from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.agent_task_status_status import AgentTaskStatusStatus
from ..models.agent_task_status_stop_reason import AgentTaskStatusStopReason
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.concurrency_queue_metadata import ConcurrencyQueueMetadata


T = TypeVar("T", bound="AgentTaskStatus")


@_attrs_define
class AgentTaskStatus:
    """
    Attributes:
        success (bool): False once the task failed or was cancelled.
        status (AgentTaskStatusStatus):
        expires_at (datetime.datetime | None): When the task's answer leaves the workspace's history window.
            Null when the plan keeps history without a limit.
        recording_url (str): The run's recording, as an absolute URL. Fetch it with the same
            API key for signed video segments.
        error (None | str): Why the run failed, when it did. `Agent reached max credits` when
            it stopped at its `maxCredits`.
        data (Any | Unset): The task's final answer: the object the task's `schema` describes
            when it was started with one, otherwise the answer as text.
            Present once the task produced an answer.
        metadata (ConcurrencyQueueMetadata | Unset): Present once a task that waited for its phone has started: the
            phone
            was running another task, so this one queued.
        live_view_url (str | Unset): A watch-only link to this run's phone: it plays the run's own live
            view, relayed by the Lusor server, with no phone-side session. Input is
            refused server-side. Present while the run is live and recording;
            absent once it ended, and on a phone or a server that cannot serve
            one.
        stop_reason (AgentTaskStatusStopReason | Unset): Why a failed run stopped early: `credit_limit_reached` when its
            whole bill (AI, Lusor cloud phone minutes and recording minutes)
            reached its `maxCredits`. Present only then.
        credits_used (int | Unset): Credits the task has been charged so far, its Lusor cloud phone
            minutes, its recording minutes and every `interact` turn on it
            included. Lusor cloud phone minutes are charged every 5 minutes
            while a run goes and everything else when it ends, so the figure
            can grow during a run and reads less than the run will cost.
    """

    success: bool
    status: AgentTaskStatusStatus
    expires_at: datetime.datetime | None
    recording_url: str
    error: None | str
    data: Any | Unset = UNSET
    metadata: ConcurrencyQueueMetadata | Unset = UNSET
    live_view_url: str | Unset = UNSET
    stop_reason: AgentTaskStatusStopReason | Unset = UNSET
    credits_used: int | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        success = self.success

        status = self.status.value

        expires_at: None | str
        if isinstance(self.expires_at, datetime.datetime):
            expires_at = self.expires_at.isoformat()
        else:
            expires_at = self.expires_at

        recording_url = self.recording_url

        error: None | str
        error = self.error

        data = self.data

        metadata: dict[str, Any] | Unset = UNSET
        if not isinstance(self.metadata, Unset):
            metadata = self.metadata.to_dict()

        live_view_url = self.live_view_url

        stop_reason: str | Unset = UNSET
        if not isinstance(self.stop_reason, Unset):
            stop_reason = self.stop_reason.value

        credits_used = self.credits_used

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "success": success,
                "status": status,
                "expiresAt": expires_at,
                "recordingUrl": recording_url,
                "error": error,
            }
        )
        if data is not UNSET:
            field_dict["data"] = data
        if metadata is not UNSET:
            field_dict["metadata"] = metadata
        if live_view_url is not UNSET:
            field_dict["liveViewUrl"] = live_view_url
        if stop_reason is not UNSET:
            field_dict["stopReason"] = stop_reason
        if credits_used is not UNSET:
            field_dict["creditsUsed"] = credits_used

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.concurrency_queue_metadata import ConcurrencyQueueMetadata  # noqa: PLC0415

        d = dict(src_dict)
        success = d.pop("success")

        status = AgentTaskStatusStatus(d.pop("status"))

        def _parse_expires_at(data: object) -> datetime.datetime | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                expires_at_type_0 = datetime.datetime.fromisoformat(data)

                return expires_at_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.datetime | None, data)

        expires_at = _parse_expires_at(d.pop("expiresAt"))

        recording_url = d.pop("recordingUrl")

        def _parse_error(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        error = _parse_error(d.pop("error"))

        data = d.pop("data", UNSET)

        _metadata = d.pop("metadata", UNSET)
        metadata: ConcurrencyQueueMetadata | Unset
        if isinstance(_metadata, Unset):
            metadata = UNSET
        else:
            metadata = ConcurrencyQueueMetadata.from_dict(_metadata)

        live_view_url = d.pop("liveViewUrl", UNSET)

        _stop_reason = d.pop("stopReason", UNSET)
        stop_reason: AgentTaskStatusStopReason | Unset
        if isinstance(_stop_reason, Unset):
            stop_reason = UNSET
        else:
            stop_reason = AgentTaskStatusStopReason(_stop_reason)

        credits_used = d.pop("creditsUsed", UNSET)

        agent_task_status = cls(
            success=success,
            status=status,
            expires_at=expires_at,
            recording_url=recording_url,
            error=error,
            data=data,
            metadata=metadata,
            live_view_url=live_view_url,
            stop_reason=stop_reason,
            credits_used=credits_used,
        )

        agent_task_status.additional_properties = d
        return agent_task_status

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
