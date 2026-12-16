from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.get_device_internet_location_response_200 import GetDeviceInternetLocationResponse200
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/internet-location".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | GetDeviceInternetLocationResponse200 | None:
    if response.status_code == 200:
        response_200 = GetDeviceInternetLocationResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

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
) -> Response[ErrorResponse | GetDeviceInternetLocationResponse200]:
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
) -> Response[ErrorResponse | GetDeviceInternetLocationResponse200]:
    """Get a Lusor Phone's Internet exit country and route

     The country the phone's Internet traffic exits from, and whether the
    phone is on its static IP (`route: "static"`) or the shared
    residential route (`route: "residential"`). `applied` is `pending`
    until the phone's route is recorded.
    `exitObserved` and `generationAt` tell whether the phone's current
    location has an exit yet.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetDeviceInternetLocationResponse200]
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
) -> ErrorResponse | GetDeviceInternetLocationResponse200 | None:
    """Get a Lusor Phone's Internet exit country and route

     The country the phone's Internet traffic exits from, and whether the
    phone is on its static IP (`route: "static"`) or the shared
    residential route (`route: "residential"`). `applied` is `pending`
    until the phone's route is recorded.
    `exitObserved` and `generationAt` tell whether the phone's current
    location has an exit yet.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetDeviceInternetLocationResponse200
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
) -> Response[ErrorResponse | GetDeviceInternetLocationResponse200]:
    """Get a Lusor Phone's Internet exit country and route

     The country the phone's Internet traffic exits from, and whether the
    phone is on its static IP (`route: "static"`) or the shared
    residential route (`route: "residential"`). `applied` is `pending`
    until the phone's route is recorded.
    `exitObserved` and `generationAt` tell whether the phone's current
    location has an exit yet.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetDeviceInternetLocationResponse200]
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
) -> ErrorResponse | GetDeviceInternetLocationResponse200 | None:
    """Get a Lusor Phone's Internet exit country and route

     The country the phone's Internet traffic exits from, and whether the
    phone is on its static IP (`route: "static"`) or the shared
    residential route (`route: "residential"`). `applied` is `pending`
    until the phone's route is recorded.
    `exitObserved` and `generationAt` tell whether the phone's current
    location has an exit yet.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetDeviceInternetLocationResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
        )
    ).parsed
