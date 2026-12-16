from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.device_geo_input import DeviceGeoInput
from ...models.error_response import ErrorResponse
from ...models.set_device_geo_response_200 import SetDeviceGeoResponse200
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: DeviceGeoInput,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "put",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/geo".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | SetDeviceGeoResponse200 | None:
    if response.status_code == 200:
        response_200 = SetDeviceGeoResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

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
) -> Response[ErrorResponse | SetDeviceGeoResponse200]:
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
    body: DeviceGeoInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[ErrorResponse | SetDeviceGeoResponse200]:
    """Set a Lusor Phone's location and timezone

     Sets the GPS location and timezone the phone reports, replacing the
    automatic match to its Internet exit IP. The setting persists across
    restarts and IP changes until it is cleared with `DELETE /geo`, or
    until the phone is wiped (Wipe & reset) or removed. It can
    disagree with the exit IP's country or timezone; that is allowed.

    The change is stored at once and given to the phone in the
    background (usually within a minute); read `apply.state` with
    `GET /geo`. Allowed for an API key on its own workspace and for
    workspace admins and members.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceGeoInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SetDeviceGeoResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
        idempotency_key=idempotency_key,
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
    body: DeviceGeoInput,
    idempotency_key: str | Unset = UNSET,
) -> ErrorResponse | SetDeviceGeoResponse200 | None:
    """Set a Lusor Phone's location and timezone

     Sets the GPS location and timezone the phone reports, replacing the
    automatic match to its Internet exit IP. The setting persists across
    restarts and IP changes until it is cleared with `DELETE /geo`, or
    until the phone is wiped (Wipe & reset) or removed. It can
    disagree with the exit IP's country or timezone; that is allowed.

    The change is stored at once and given to the phone in the
    background (usually within a minute); read `apply.state` with
    `GET /geo`. Allowed for an API key on its own workspace and for
    workspace admins and members.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceGeoInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SetDeviceGeoResponse200
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        body=body,
        idempotency_key=idempotency_key,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: DeviceGeoInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[ErrorResponse | SetDeviceGeoResponse200]:
    """Set a Lusor Phone's location and timezone

     Sets the GPS location and timezone the phone reports, replacing the
    automatic match to its Internet exit IP. The setting persists across
    restarts and IP changes until it is cleared with `DELETE /geo`, or
    until the phone is wiped (Wipe & reset) or removed. It can
    disagree with the exit IP's country or timezone; that is allowed.

    The change is stored at once and given to the phone in the
    background (usually within a minute); read `apply.state` with
    `GET /geo`. Allowed for an API key on its own workspace and for
    workspace admins and members.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceGeoInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SetDeviceGeoResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
        idempotency_key=idempotency_key,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: DeviceGeoInput,
    idempotency_key: str | Unset = UNSET,
) -> ErrorResponse | SetDeviceGeoResponse200 | None:
    """Set a Lusor Phone's location and timezone

     Sets the GPS location and timezone the phone reports, replacing the
    automatic match to its Internet exit IP. The setting persists across
    restarts and IP changes until it is cleared with `DELETE /geo`, or
    until the phone is wiped (Wipe & reset) or removed. It can
    disagree with the exit IP's country or timezone; that is allowed.

    The change is stored at once and given to the phone in the
    background (usually within a minute); read `apply.state` with
    `GET /geo`. Allowed for an API key on its own workspace and for
    workspace admins and members.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceGeoInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SetDeviceGeoResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            body=body,
            idempotency_key=idempotency_key,
        )
    ).parsed
