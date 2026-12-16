from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.installed_apps import InstalledApps
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    include_system: bool | Unset = False,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    params["includeSystem"] = include_system

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/apps".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | InstalledApps | None:
    if response.status_code == 200:
        response_200 = InstalledApps.from_dict(response.json())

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
) -> Response[ErrorResponse | InstalledApps]:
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
    include_system: bool | Unset = False,
) -> Response[ErrorResponse | InstalledApps]:
    """List the apps installed on a phone

     Lists the apps installed on the phone. On Android each app is its
    package name. On an iPhone each app is its bundle id, with its name
    and version when the phone reports them.

    An iPhone whose Lusor software can't list apps yet answers
    `unsupported: true` with an empty `apps` and a `note`.

    On a Lusor Phone, an API-key read meters phone minutes like any
    other direct action.

    Args:
        workspace_id (UUID):
        device_id (str):
        include_system (bool | Unset):  Default: False.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | InstalledApps]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        include_system=include_system,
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
    include_system: bool | Unset = False,
) -> ErrorResponse | InstalledApps | None:
    """List the apps installed on a phone

     Lists the apps installed on the phone. On Android each app is its
    package name. On an iPhone each app is its bundle id, with its name
    and version when the phone reports them.

    An iPhone whose Lusor software can't list apps yet answers
    `unsupported: true` with an empty `apps` and a `note`.

    On a Lusor Phone, an API-key read meters phone minutes like any
    other direct action.

    Args:
        workspace_id (UUID):
        device_id (str):
        include_system (bool | Unset):  Default: False.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | InstalledApps
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        include_system=include_system,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    include_system: bool | Unset = False,
) -> Response[ErrorResponse | InstalledApps]:
    """List the apps installed on a phone

     Lists the apps installed on the phone. On Android each app is its
    package name. On an iPhone each app is its bundle id, with its name
    and version when the phone reports them.

    An iPhone whose Lusor software can't list apps yet answers
    `unsupported: true` with an empty `apps` and a `note`.

    On a Lusor Phone, an API-key read meters phone minutes like any
    other direct action.

    Args:
        workspace_id (UUID):
        device_id (str):
        include_system (bool | Unset):  Default: False.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | InstalledApps]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        include_system=include_system,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    include_system: bool | Unset = False,
) -> ErrorResponse | InstalledApps | None:
    """List the apps installed on a phone

     Lists the apps installed on the phone. On Android each app is its
    package name. On an iPhone each app is its bundle id, with its name
    and version when the phone reports them.

    An iPhone whose Lusor software can't list apps yet answers
    `unsupported: true` with an empty `apps` and a `note`.

    On a Lusor Phone, an API-key read meters phone minutes like any
    other direct action.

    Args:
        workspace_id (UUID):
        device_id (str):
        include_system (bool | Unset):  Default: False.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | InstalledApps
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            include_system=include_system,
        )
    ).parsed
