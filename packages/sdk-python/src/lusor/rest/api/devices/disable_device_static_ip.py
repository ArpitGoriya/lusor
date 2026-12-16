from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.disable_device_static_ip_response_200 import DisableDeviceStaticIpResponse200
from ...models.error_response import ErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "delete",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/static-ip".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> DisableDeviceStaticIpResponse200 | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = DisableDeviceStaticIpResponse200.from_dict(response.json())

        return response_200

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
) -> Response[DisableDeviceStaticIpResponse200 | ErrorResponse]:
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
) -> Response[DisableDeviceStaticIpResponse200 | ErrorResponse]:
    """Take a Lusor Phone off its static IP

     Moves the phone back to the shared residential route. Its static IP
    is kept, unrenewed, to the end of its paid term; nothing is refunded.
    An API key may use phones in its own workspace; a signed-in user
    needs the admin role.

    **Retries:** safe: a phone already off its static IP answers `disabled`.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[DisableDeviceStaticIpResponse200 | ErrorResponse]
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
) -> DisableDeviceStaticIpResponse200 | ErrorResponse | None:
    """Take a Lusor Phone off its static IP

     Moves the phone back to the shared residential route. Its static IP
    is kept, unrenewed, to the end of its paid term; nothing is refunded.
    An API key may use phones in its own workspace; a signed-in user
    needs the admin role.

    **Retries:** safe: a phone already off its static IP answers `disabled`.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        DisableDeviceStaticIpResponse200 | ErrorResponse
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
) -> Response[DisableDeviceStaticIpResponse200 | ErrorResponse]:
    """Take a Lusor Phone off its static IP

     Moves the phone back to the shared residential route. Its static IP
    is kept, unrenewed, to the end of its paid term; nothing is refunded.
    An API key may use phones in its own workspace; a signed-in user
    needs the admin role.

    **Retries:** safe: a phone already off its static IP answers `disabled`.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[DisableDeviceStaticIpResponse200 | ErrorResponse]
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
) -> DisableDeviceStaticIpResponse200 | ErrorResponse | None:
    """Take a Lusor Phone off its static IP

     Moves the phone back to the shared residential route. Its static IP
    is kept, unrenewed, to the end of its paid term; nothing is refunded.
    An API key may use phones in its own workspace; a signed-in user
    needs the admin role.

    **Retries:** safe: a phone already off its static IP answers `disabled`.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        DisableDeviceStaticIpResponse200 | ErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
        )
    ).parsed
