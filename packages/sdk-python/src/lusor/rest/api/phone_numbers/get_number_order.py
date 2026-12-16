from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.get_number_order_response_200 import GetNumberOrderResponse200
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    order_id: UUID,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/number-orders/{order_id}".format(
            workspace_id=quote(str(workspace_id), safe=""),
            order_id=quote(str(order_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | GetNumberOrderResponse200 | None:
    if response.status_code == 200:
        response_200 = GetNumberOrderResponse200.from_dict(response.json())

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
) -> Response[ErrorResponse | GetNumberOrderResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    order_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | GetNumberOrderResponse200]:
    """Get a number order

    Args:
        workspace_id (UUID):
        order_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetNumberOrderResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        order_id=order_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    order_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | GetNumberOrderResponse200 | None:
    """Get a number order

    Args:
        workspace_id (UUID):
        order_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetNumberOrderResponse200
    """

    return sync_detailed(
        workspace_id=workspace_id,
        order_id=order_id,
        client=client,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    order_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | GetNumberOrderResponse200]:
    """Get a number order

    Args:
        workspace_id (UUID):
        order_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetNumberOrderResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        order_id=order_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    order_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | GetNumberOrderResponse200 | None:
    """Get a number order

    Args:
        workspace_id (UUID):
        order_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetNumberOrderResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            order_id=order_id,
            client=client,
        )
    ).parsed
