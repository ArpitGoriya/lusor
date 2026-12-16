from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...models.get_device_static_ip_response_200 import GetDeviceStaticIpResponse200
from ...models.get_device_static_ip_response_202 import GetDeviceStaticIpResponse202
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    operation: str | Unset = UNSET,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    params["operation"] = operation

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/static-ip".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202 | None:
    if response.status_code == 200:
        response_200 = GetDeviceStaticIpResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 202:
        response_202 = GetDeviceStaticIpResponse202.from_dict(response.json())

        return response_202

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 402:
        response_402 = ErrorResponse.from_dict(response.json())

        return response_402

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
) -> Response[Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202]:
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
    operation: str | Unset = UNSET,
) -> Response[Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202]:
    """Get a Lusor Phone's static IP status

     Without `operation`, returns the phone's static IP state. With the
    `operation` id returned when a static IP was requested, returns that
    operation's outcome: `200` once it settled, `202` while it is still
    in progress (poll again).

    Args:
        workspace_id (UUID):
        device_id (str):
        operation (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        operation=operation,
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
    operation: str | Unset = UNSET,
) -> Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202 | None:
    """Get a Lusor Phone's static IP status

     Without `operation`, returns the phone's static IP state. With the
    `operation` id returned when a static IP was requested, returns that
    operation's outcome: `200` once it settled, `202` while it is still
    in progress (poll again).

    Args:
        workspace_id (UUID):
        device_id (str):
        operation (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        operation=operation,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    operation: str | Unset = UNSET,
) -> Response[Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202]:
    """Get a Lusor Phone's static IP status

     Without `operation`, returns the phone's static IP state. With the
    `operation` id returned when a static IP was requested, returns that
    operation's outcome: `200` once it settled, `202` while it is still
    in progress (poll again).

    Args:
        workspace_id (UUID):
        device_id (str):
        operation (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        operation=operation,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    operation: str | Unset = UNSET,
) -> Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202 | None:
    """Get a Lusor Phone's static IP status

     Without `operation`, returns the phone's static IP state. With the
    `operation` id returned when a static IP was requested, returns that
    operation's outcome: `200` once it settled, `202` while it is still
    in progress (poll again).

    Args:
        workspace_id (UUID):
        device_id (str):
        operation (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | GetDeviceStaticIpResponse200 | GetDeviceStaticIpResponse202
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            operation=operation,
        )
    ).parsed
