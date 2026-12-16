from http import HTTPStatus
from typing import Any

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_detail_response import AgentDetailResponse
from ...models.error_response import ErrorResponse
from ...models.workspace_scope_input import WorkspaceScopeInput
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/agents/primary",
    }

    if not isinstance(body, Unset):
        _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AgentDetailResponse | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = AgentDetailResponse.from_dict(response.json())

        return response_200

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[AgentDetailResponse | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> Response[AgentDetailResponse | ErrorResponse]:
    """Get or create the workspace's primary agent

     Returns the workspace's primary agent, restoring it if it was
    archived or creating it if the workspace has none. Idempotent:
    repeated calls return the same agent.

    **Retries:** safe without an `Idempotency-Key`: a workspace has one primary agent, so a repeat
    returns the same one.

    Args:
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentDetailResponse | ErrorResponse]
    """

    kwargs = _get_kwargs(
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> AgentDetailResponse | ErrorResponse | None:
    """Get or create the workspace's primary agent

     Returns the workspace's primary agent, restoring it if it was
    archived or creating it if the workspace has none. Idempotent:
    repeated calls return the same agent.

    **Retries:** safe without an `Idempotency-Key`: a workspace has one primary agent, so a repeat
    returns the same one.

    Args:
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentDetailResponse | ErrorResponse
    """

    return sync_detailed(
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> Response[AgentDetailResponse | ErrorResponse]:
    """Get or create the workspace's primary agent

     Returns the workspace's primary agent, restoring it if it was
    archived or creating it if the workspace has none. Idempotent:
    repeated calls return the same agent.

    **Retries:** safe without an `Idempotency-Key`: a workspace has one primary agent, so a repeat
    returns the same one.

    Args:
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentDetailResponse | ErrorResponse]
    """

    kwargs = _get_kwargs(
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> AgentDetailResponse | ErrorResponse | None:
    """Get or create the workspace's primary agent

     Returns the workspace's primary agent, restoring it if it was
    archived or creating it if the workspace has none. Idempotent:
    repeated calls return the same agent.

    **Retries:** safe without an `Idempotency-Key`: a workspace has one primary agent, so a repeat
    returns the same one.

    Args:
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentDetailResponse | ErrorResponse
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
        )
    ).parsed
