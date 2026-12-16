from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...models.restart_device_response_202 import RestartDeviceResponse202
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/restart".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Busy | ErrorResponse | RestartDeviceResponse202 | None:
    if response.status_code == 202:
        response_202 = RestartDeviceResponse202.from_dict(response.json())

        return response_202

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 402:
        response_402 = ErrorResponse.from_dict(response.json())

        return response_402

    if response.status_code == 403:
        response_403 = ErrorResponse.from_dict(response.json())

        return response_403

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if response.status_code == 429:
        response_429 = Busy.from_dict(response.json())

        return response_429

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[Busy | ErrorResponse | RestartDeviceResponse202]:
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
) -> Response[Busy | ErrorResponse | RestartDeviceResponse202]:
    """Restart a phone

     Restarts the phone. Nothing on it is erased. Answers `202`; follow the
    progress with `GET …/restart` until it reads `back`, `needs_unlock`
    or `failed` (a few minutes). Tasks can't run on the phone while it
    restarts.

    Lusor Phones and Android phones with full access can be restarted;
    other phones answer 409 `not_supported`. An Android phone in limited
    access answers 409 `full_access_required`, and an offline Android
    phone 409 `device_offline`. Refused with 409 `phone_busy` while the
    phone runs a task, or is restarting, resetting or still being set up. One
    restart per phone per minute. An API key may restart phones in its
    own workspace; a signed-in user needs the admin role.

    **Retries:** not safe once accepted: a later call is a new restart. On a lost response (`503
    restart_outcome_unknown`), read `GET …/restart` before calling again.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | RestartDeviceResponse202]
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
) -> Busy | ErrorResponse | RestartDeviceResponse202 | None:
    """Restart a phone

     Restarts the phone. Nothing on it is erased. Answers `202`; follow the
    progress with `GET …/restart` until it reads `back`, `needs_unlock`
    or `failed` (a few minutes). Tasks can't run on the phone while it
    restarts.

    Lusor Phones and Android phones with full access can be restarted;
    other phones answer 409 `not_supported`. An Android phone in limited
    access answers 409 `full_access_required`, and an offline Android
    phone 409 `device_offline`. Refused with 409 `phone_busy` while the
    phone runs a task, or is restarting, resetting or still being set up. One
    restart per phone per minute. An API key may restart phones in its
    own workspace; a signed-in user needs the admin role.

    **Retries:** not safe once accepted: a later call is a new restart. On a lost response (`503
    restart_outcome_unknown`), read `GET …/restart` before calling again.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | RestartDeviceResponse202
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
) -> Response[Busy | ErrorResponse | RestartDeviceResponse202]:
    """Restart a phone

     Restarts the phone. Nothing on it is erased. Answers `202`; follow the
    progress with `GET …/restart` until it reads `back`, `needs_unlock`
    or `failed` (a few minutes). Tasks can't run on the phone while it
    restarts.

    Lusor Phones and Android phones with full access can be restarted;
    other phones answer 409 `not_supported`. An Android phone in limited
    access answers 409 `full_access_required`, and an offline Android
    phone 409 `device_offline`. Refused with 409 `phone_busy` while the
    phone runs a task, or is restarting, resetting or still being set up. One
    restart per phone per minute. An API key may restart phones in its
    own workspace; a signed-in user needs the admin role.

    **Retries:** not safe once accepted: a later call is a new restart. On a lost response (`503
    restart_outcome_unknown`), read `GET …/restart` before calling again.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | RestartDeviceResponse202]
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
) -> Busy | ErrorResponse | RestartDeviceResponse202 | None:
    """Restart a phone

     Restarts the phone. Nothing on it is erased. Answers `202`; follow the
    progress with `GET …/restart` until it reads `back`, `needs_unlock`
    or `failed` (a few minutes). Tasks can't run on the phone while it
    restarts.

    Lusor Phones and Android phones with full access can be restarted;
    other phones answer 409 `not_supported`. An Android phone in limited
    access answers 409 `full_access_required`, and an offline Android
    phone 409 `device_offline`. Refused with 409 `phone_busy` while the
    phone runs a task, or is restarting, resetting or still being set up. One
    restart per phone per minute. An API key may restart phones in its
    own workspace; a signed-in user needs the admin role.

    **Retries:** not safe once accepted: a later call is a new restart. On a lost response (`503
    restart_outcome_unknown`), read `GET …/restart` before calling again.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | RestartDeviceResponse202
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
        )
    ).parsed
