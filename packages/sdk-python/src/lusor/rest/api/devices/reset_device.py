from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.reset_device_response_202 import ResetDeviceResponse202
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/reset".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ResetDeviceResponse202 | None:
    if response.status_code == 202:
        response_202 = ResetDeviceResponse202.from_dict(response.json())

        return response_202

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 403:
        response_403 = ErrorResponse.from_dict(response.json())

        return response_403

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ResetDeviceResponse202]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | ResetDeviceResponse202]:
    """Wipe a Lusor Phone (destructive)

     **Destructive and irreversible.** Wipes the phone back to a freshly
    provisioned state: every installed app, account sign-in, file and
    setting on it is erased, and a GPS location set on it is cleared.
    The phone stays in its workspace and on the plan. Answers `202`;
    follow the progress with `GET …/reset` (minutes).

    Refused with 409 while the phone runs a session (`device_busy`; stop
    it first) or is already being wiped (`reset_in_progress`). An API key
    may wipe phones in its own workspace; a signed-in user needs the
    admin role. Confirm with the person you act for before calling.

    **Retries:** not safe once the wipe has finished: a later call is a new wipe. On a lost response
    (`503 reset_outcome_unknown`), read `GET …/reset` before calling again.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ResetDeviceResponse202]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | ResetDeviceResponse202 | None:
    """Wipe a Lusor Phone (destructive)

     **Destructive and irreversible.** Wipes the phone back to a freshly
    provisioned state: every installed app, account sign-in, file and
    setting on it is erased, and a GPS location set on it is cleared.
    The phone stays in its workspace and on the plan. Answers `202`;
    follow the progress with `GET …/reset` (minutes).

    Refused with 409 while the phone runs a session (`device_busy`; stop
    it first) or is already being wiped (`reset_in_progress`). An API key
    may wipe phones in its own workspace; a signed-in user needs the
    admin role. Confirm with the person you act for before calling.

    **Retries:** not safe once the wipe has finished: a later call is a new wipe. On a lost response
    (`503 reset_outcome_unknown`), read `GET …/reset` before calling again.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ResetDeviceResponse202
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | ResetDeviceResponse202]:
    """Wipe a Lusor Phone (destructive)

     **Destructive and irreversible.** Wipes the phone back to a freshly
    provisioned state: every installed app, account sign-in, file and
    setting on it is erased, and a GPS location set on it is cleared.
    The phone stays in its workspace and on the plan. Answers `202`;
    follow the progress with `GET …/reset` (minutes).

    Refused with 409 while the phone runs a session (`device_busy`; stop
    it first) or is already being wiped (`reset_in_progress`). An API key
    may wipe phones in its own workspace; a signed-in user needs the
    admin role. Confirm with the person you act for before calling.

    **Retries:** not safe once the wipe has finished: a later call is a new wipe. On a lost response
    (`503 reset_outcome_unknown`), read `GET …/reset` before calling again.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ResetDeviceResponse202]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | ResetDeviceResponse202 | None:
    """Wipe a Lusor Phone (destructive)

     **Destructive and irreversible.** Wipes the phone back to a freshly
    provisioned state: every installed app, account sign-in, file and
    setting on it is erased, and a GPS location set on it is cleared.
    The phone stays in its workspace and on the plan. Answers `202`;
    follow the progress with `GET …/reset` (minutes).

    Refused with 409 while the phone runs a session (`device_busy`; stop
    it first) or is already being wiped (`reset_in_progress`). An API key
    may wipe phones in its own workspace; a signed-in user needs the
    admin role. Confirm with the person you act for before calling.

    **Retries:** not safe once the wipe has finished: a later call is a new wipe. On a lost response
    (`503 reset_outcome_unknown`), read `GET …/reset` before calling again.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ResetDeviceResponse202
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
        )
    ).parsed
