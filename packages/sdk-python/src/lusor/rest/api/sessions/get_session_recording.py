from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.session_recording_response import SessionRecordingResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: str,
    *,
    workspace_id: UUID | Unset = UNSET,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/sessions/{id}/recording".format(
            id=quote(str(id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | SessionRecordingResponse | None:
    if response.status_code == 200:
        response_200 = SessionRecordingResponse.from_dict(response.json())

        return response_200

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 402:
        response_402 = ErrorResponse.from_dict(response.json())

        return response_402

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | SessionRecordingResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | SessionRecordingResponse]:
    """Get the session's video recording

     Returns signed URLs for the recording's MP4 segments, in order.
    URLs expire at each segment's `expires_at` (Unix seconds); fetch
    this endpoint again for fresh ones.

    `recording_status` is always present:

    - `absent`: the session has no recording.
    - `pending`: the recording is still being finalized. Poll again.
    - `complete`: finished. When `data` is present it is always
      `complete`.
    - `failed`: finalization failed; `recording_status_reason` says
      why.
    - `unavailable`: the phone could not record the session;
      `recording_status_reason` says why: `screen_locked`, `screen_off`,
      `projection_stopped` (screen sharing was stopped on the phone),
      `projection_consent_failed` (screen sharing wasn't allowed),
      `background_start_blocked` (on Xiaomi, Redmi and POCO phones,
      Lusor needs "Display pop-up windows while running in the
      background"), `consent_not_shown` (the phone didn't show the
      screen sharing request) or `recorder_unconfirmed`. More reasons
      may be added.

    `data` is null until there is playable media. A recording follows
    the workspace's history window: past it, `402` with
    `reason: "history_window"`, unless the plan includes video replay
    or the recording was made on a paid Lusor Phone plan.

    Args:
        id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SessionRecordingResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        workspace_id=workspace_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | SessionRecordingResponse | None:
    """Get the session's video recording

     Returns signed URLs for the recording's MP4 segments, in order.
    URLs expire at each segment's `expires_at` (Unix seconds); fetch
    this endpoint again for fresh ones.

    `recording_status` is always present:

    - `absent`: the session has no recording.
    - `pending`: the recording is still being finalized. Poll again.
    - `complete`: finished. When `data` is present it is always
      `complete`.
    - `failed`: finalization failed; `recording_status_reason` says
      why.
    - `unavailable`: the phone could not record the session;
      `recording_status_reason` says why: `screen_locked`, `screen_off`,
      `projection_stopped` (screen sharing was stopped on the phone),
      `projection_consent_failed` (screen sharing wasn't allowed),
      `background_start_blocked` (on Xiaomi, Redmi and POCO phones,
      Lusor needs "Display pop-up windows while running in the
      background"), `consent_not_shown` (the phone didn't show the
      screen sharing request) or `recorder_unconfirmed`. More reasons
      may be added.

    `data` is null until there is playable media. A recording follows
    the workspace's history window: past it, `402` with
    `reason: "history_window"`, unless the plan includes video replay
    or the recording was made on a paid Lusor Phone plan.

    Args:
        id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SessionRecordingResponse
    """

    return sync_detailed(
        id=id,
        client=client,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | SessionRecordingResponse]:
    """Get the session's video recording

     Returns signed URLs for the recording's MP4 segments, in order.
    URLs expire at each segment's `expires_at` (Unix seconds); fetch
    this endpoint again for fresh ones.

    `recording_status` is always present:

    - `absent`: the session has no recording.
    - `pending`: the recording is still being finalized. Poll again.
    - `complete`: finished. When `data` is present it is always
      `complete`.
    - `failed`: finalization failed; `recording_status_reason` says
      why.
    - `unavailable`: the phone could not record the session;
      `recording_status_reason` says why: `screen_locked`, `screen_off`,
      `projection_stopped` (screen sharing was stopped on the phone),
      `projection_consent_failed` (screen sharing wasn't allowed),
      `background_start_blocked` (on Xiaomi, Redmi and POCO phones,
      Lusor needs "Display pop-up windows while running in the
      background"), `consent_not_shown` (the phone didn't show the
      screen sharing request) or `recorder_unconfirmed`. More reasons
      may be added.

    `data` is null until there is playable media. A recording follows
    the workspace's history window: past it, `402` with
    `reason: "history_window"`, unless the plan includes video replay
    or the recording was made on a paid Lusor Phone plan.

    Args:
        id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SessionRecordingResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | SessionRecordingResponse | None:
    """Get the session's video recording

     Returns signed URLs for the recording's MP4 segments, in order.
    URLs expire at each segment's `expires_at` (Unix seconds); fetch
    this endpoint again for fresh ones.

    `recording_status` is always present:

    - `absent`: the session has no recording.
    - `pending`: the recording is still being finalized. Poll again.
    - `complete`: finished. When `data` is present it is always
      `complete`.
    - `failed`: finalization failed; `recording_status_reason` says
      why.
    - `unavailable`: the phone could not record the session;
      `recording_status_reason` says why: `screen_locked`, `screen_off`,
      `projection_stopped` (screen sharing was stopped on the phone),
      `projection_consent_failed` (screen sharing wasn't allowed),
      `background_start_blocked` (on Xiaomi, Redmi and POCO phones,
      Lusor needs "Display pop-up windows while running in the
      background"), `consent_not_shown` (the phone didn't show the
      screen sharing request) or `recorder_unconfirmed`. More reasons
      may be added.

    `data` is null until there is playable media. A recording follows
    the workspace's history window: past it, `402` with
    `reason: "history_window"`, unless the plan includes video replay
    or the recording was made on a paid Lusor Phone plan.

    Args:
        id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SessionRecordingResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            workspace_id=workspace_id,
        )
    ).parsed
