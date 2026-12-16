from http import HTTPStatus
from typing import Any, cast
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_detail_response import AgentDetailResponse
from ...models.error_response import ErrorResponse
from ...models.workspace_scope_input import WorkspaceScopeInput
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: UUID,
    *,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/agents/{id}/restore".format(
            id=quote(str(id), safe=""),
        ),
    }

    if not isinstance(body, Unset):
        _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AgentDetailResponse | Any | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = AgentDetailResponse.from_dict(response.json())

        return response_200

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 410:
        response_410 = cast(Any, None)
        return response_410

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[AgentDetailResponse | Any | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> Response[AgentDetailResponse | Any | ErrorResponse]:
    """Restore an archived agent within its 30-day window

     **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same restored state.

    Args:
        id (UUID):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentDetailResponse | Any | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> AgentDetailResponse | Any | ErrorResponse | None:
    """Restore an archived agent within its 30-day window

     **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same restored state.

    Args:
        id (UUID):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentDetailResponse | Any | ErrorResponse
    """

    return sync_detailed(
        id=id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> Response[AgentDetailResponse | Any | ErrorResponse]:
    """Restore an archived agent within its 30-day window

     **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same restored state.

    Args:
        id (UUID):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentDetailResponse | Any | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> AgentDetailResponse | Any | ErrorResponse | None:
    """Restore an archived agent within its 30-day window

     **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same restored state.

    Args:
        id (UUID):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentDetailResponse | Any | ErrorResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
        )
    ).parsed
