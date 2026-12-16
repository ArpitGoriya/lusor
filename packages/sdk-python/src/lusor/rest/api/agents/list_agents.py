from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_list_response import AgentListResponse
from ...models.error_response import ErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = UNSET,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params["cursor"] = cursor

    params["limit"] = limit

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/agents",
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AgentListResponse | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = AgentListResponse.from_dict(response.json())

        return response_200

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[AgentListResponse | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = UNSET,
) -> Response[AgentListResponse | ErrorResponse]:
    """List active agents

     Without `limit` or `cursor`, returns every active agent, newest created
    first; only the 50 agents with the newest sessions carry a latest-turn
    preview. With either parameter, returns one page ordered by
    `activityAt` (newest first), every row with its own preview, plus
    `nextCursor`/`hasMore`. `activityAt` only increases, so walking the
    cursor never repeats a row. Order is most-recent activity first; an
    agent that becomes active during a walk moves to the head and is
    returned by a fresh first-page read, not by later pages.

    Args:
        workspace_id (UUID | Unset):
        cursor (str | Unset):
        limit (int | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentListResponse | ErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        cursor=cursor,
        limit=limit,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = UNSET,
) -> AgentListResponse | ErrorResponse | None:
    """List active agents

     Without `limit` or `cursor`, returns every active agent, newest created
    first; only the 50 agents with the newest sessions carry a latest-turn
    preview. With either parameter, returns one page ordered by
    `activityAt` (newest first), every row with its own preview, plus
    `nextCursor`/`hasMore`. `activityAt` only increases, so walking the
    cursor never repeats a row. Order is most-recent activity first; an
    agent that becomes active during a walk moves to the head and is
    returned by a fresh first-page read, not by later pages.

    Args:
        workspace_id (UUID | Unset):
        cursor (str | Unset):
        limit (int | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentListResponse | ErrorResponse
    """

    return sync_detailed(
        client=client,
        workspace_id=workspace_id,
        cursor=cursor,
        limit=limit,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = UNSET,
) -> Response[AgentListResponse | ErrorResponse]:
    """List active agents

     Without `limit` or `cursor`, returns every active agent, newest created
    first; only the 50 agents with the newest sessions carry a latest-turn
    preview. With either parameter, returns one page ordered by
    `activityAt` (newest first), every row with its own preview, plus
    `nextCursor`/`hasMore`. `activityAt` only increases, so walking the
    cursor never repeats a row. Order is most-recent activity first; an
    agent that becomes active during a walk moves to the head and is
    returned by a fresh first-page read, not by later pages.

    Args:
        workspace_id (UUID | Unset):
        cursor (str | Unset):
        limit (int | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentListResponse | ErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        cursor=cursor,
        limit=limit,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = UNSET,
) -> AgentListResponse | ErrorResponse | None:
    """List active agents

     Without `limit` or `cursor`, returns every active agent, newest created
    first; only the 50 agents with the newest sessions carry a latest-turn
    preview. With either parameter, returns one page ordered by
    `activityAt` (newest first), every row with its own preview, plus
    `nextCursor`/`hasMore`. `activityAt` only increases, so walking the
    cursor never repeats a row. Order is most-recent activity first; an
    agent that becomes active during a walk moves to the head and is
    returned by a fresh first-page read, not by later pages.

    Args:
        workspace_id (UUID | Unset):
        cursor (str | Unset):
        limit (int | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentListResponse | ErrorResponse
    """

    return (
        await asyncio_detailed(
            client=client,
            workspace_id=workspace_id,
            cursor=cursor,
            limit=limit,
        )
    ).parsed
