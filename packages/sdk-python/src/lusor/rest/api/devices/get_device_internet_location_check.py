from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...models.get_device_internet_location_check_response_200 import GetDeviceInternetLocationCheckResponse200
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/internet-location/check".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200 | None:
    if response.status_code == 200:
        response_200 = GetDeviceInternetLocationCheckResponse200.from_dict(response.json())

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
) -> Response[Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200]:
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
) -> Response[Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200]:
    """Get a Lusor Phone's last public IP check

     The last check started with `POST …/internet-location/check`: the
    IP, city, region, country and network the phone's traffic exits
    from, read on the phone itself. `null` before the first check, and
    again after `POST …/internet-location/rotate` gives the phone a new
    IP. `state` is `pending` while a check runs; read again until it is
    not.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200]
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
) -> Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200 | None:
    """Get a Lusor Phone's last public IP check

     The last check started with `POST …/internet-location/check`: the
    IP, city, region, country and network the phone's traffic exits
    from, read on the phone itself. `null` before the first check, and
    again after `POST …/internet-location/rotate` gives the phone a new
    IP. `state` is `pending` while a check runs; read again until it is
    not.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200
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
) -> Response[Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200]:
    """Get a Lusor Phone's last public IP check

     The last check started with `POST …/internet-location/check`: the
    IP, city, region, country and network the phone's traffic exits
    from, read on the phone itself. `null` before the first check, and
    again after `POST …/internet-location/rotate` gives the phone a new
    IP. `state` is `pending` while a check runs; read again until it is
    not.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200]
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
) -> Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200 | None:
    """Get a Lusor Phone's last public IP check

     The last check started with `POST …/internet-location/check`: the
    IP, city, region, country and network the phone's traffic exits
    from, read on the phone itself. `null` before the first check, and
    again after `POST …/internet-location/rotate` gives the phone a new
    IP. `state` is `pending` while a check runs; read again until it is
    not.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | GetDeviceInternetLocationCheckResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
        )
    ).parsed
