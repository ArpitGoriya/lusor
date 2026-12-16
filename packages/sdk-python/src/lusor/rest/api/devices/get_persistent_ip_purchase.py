from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.get_persistent_ip_purchase_response_200 import GetPersistentIpPurchaseResponse200
from ...types import UNSET, Response, Unset


def _get_kwargs(
    operation_id: UUID,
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
        "url": "/v1/internet/persistent-ips/operations/{operation_id}".format(
            operation_id=quote(str(operation_id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | GetPersistentIpPurchaseResponse200 | None:
    if response.status_code == 200:
        response_200 = GetPersistentIpPurchaseResponse200.from_dict(response.json())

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

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | GetPersistentIpPurchaseResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    operation_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | GetPersistentIpPurchaseResponse200]:
    """Get a Persistent IP purchase's outcome

     `pending` while it runs; `ordered` with the new IP's `proxyId`;
    `not_charged` (nothing was charged, with `error` and `message`); or
    `refused` / `busy` / `needs_review`: the IP was not bought and the
    charge was reversed (`reversed`).

    Args:
        operation_id (UUID):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetPersistentIpPurchaseResponse200]
    """

    kwargs = _get_kwargs(
        operation_id=operation_id,
        workspace_id=workspace_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    operation_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | GetPersistentIpPurchaseResponse200 | None:
    """Get a Persistent IP purchase's outcome

     `pending` while it runs; `ordered` with the new IP's `proxyId`;
    `not_charged` (nothing was charged, with `error` and `message`); or
    `refused` / `busy` / `needs_review`: the IP was not bought and the
    charge was reversed (`reversed`).

    Args:
        operation_id (UUID):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetPersistentIpPurchaseResponse200
    """

    return sync_detailed(
        operation_id=operation_id,
        client=client,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    operation_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | GetPersistentIpPurchaseResponse200]:
    """Get a Persistent IP purchase's outcome

     `pending` while it runs; `ordered` with the new IP's `proxyId`;
    `not_charged` (nothing was charged, with `error` and `message`); or
    `refused` / `busy` / `needs_review`: the IP was not bought and the
    charge was reversed (`reversed`).

    Args:
        operation_id (UUID):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetPersistentIpPurchaseResponse200]
    """

    kwargs = _get_kwargs(
        operation_id=operation_id,
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    operation_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | GetPersistentIpPurchaseResponse200 | None:
    """Get a Persistent IP purchase's outcome

     `pending` while it runs; `ordered` with the new IP's `proxyId`;
    `not_charged` (nothing was charged, with `error` and `message`); or
    `refused` / `busy` / `needs_review`: the IP was not bought and the
    charge was reversed (`reversed`).

    Args:
        operation_id (UUID):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetPersistentIpPurchaseResponse200
    """

    return (
        await asyncio_detailed(
            operation_id=operation_id,
            client=client,
            workspace_id=workspace_id,
        )
    ).parsed
