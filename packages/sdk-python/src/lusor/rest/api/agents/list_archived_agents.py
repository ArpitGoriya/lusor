from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_list_response import AgentListResponse
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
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
        "url": "/v1/agents/trash",
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 200:
        response_200 = AgentListResponse.from_dict(response.json())

        return response_200

    if response.status_code == 400:

        def _parse_response_400(data: object) -> ErrorResponse | ValidationErrorResponse:
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                response_400_type_0 = ValidationErrorResponse.from_dict(data)

                return response_400_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            if not isinstance(data, dict):
                raise TypeError()
            response_400_type_1 = ErrorResponse.from_dict(data)

            return response_400_type_1

        response_400 = _parse_response_400(response.json())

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
) -> Response[AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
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
) -> Response[AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """List agents recoverable within the 30-day restore window

     Lists archived agents in the authenticated tenant and selected workspace
    with a non-null `purgeAfter` strictly later than the query time. Expired
    and already-purged agents are excluded. This read does not purge rows.
    Ordered by `purgeAfter` ascending (nearest deadline first), then `id`.
    Each entry includes identity/profile fields, `archivedAt`, `purgeAfter`,
    and minimal thread preview (`lastTurnAt`, `lastTurnSnippet`); no full
    turn history is returned. Pass an entry's `id` to
    `POST /v1/agents/{id}/restore` in the same workspace before its deadline.
    Active roster and detail endpoints continue to hide archived agents.
    API keys default to their bound workspace and cannot select another
    workspace.

    Args:
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """List agents recoverable within the 30-day restore window

     Lists archived agents in the authenticated tenant and selected workspace
    with a non-null `purgeAfter` strictly later than the query time. Expired
    and already-purged agents are excluded. This read does not purge rows.
    Ordered by `purgeAfter` ascending (nearest deadline first), then `id`.
    Each entry includes identity/profile fields, `archivedAt`, `purgeAfter`,
    and minimal thread preview (`lastTurnAt`, `lastTurnSnippet`); no full
    turn history is returned. Pass an entry's `id` to
    `POST /v1/agents/{id}/restore` in the same workspace before its deadline.
    Active roster and detail endpoints continue to hide archived agents.
    API keys default to their bound workspace and cannot select another
    workspace.

    Args:
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        client=client,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """List agents recoverable within the 30-day restore window

     Lists archived agents in the authenticated tenant and selected workspace
    with a non-null `purgeAfter` strictly later than the query time. Expired
    and already-purged agents are excluded. This read does not purge rows.
    Ordered by `purgeAfter` ascending (nearest deadline first), then `id`.
    Each entry includes identity/profile fields, `archivedAt`, `purgeAfter`,
    and minimal thread preview (`lastTurnAt`, `lastTurnSnippet`); no full
    turn history is returned. Pass an entry's `id` to
    `POST /v1/agents/{id}/restore` in the same workspace before its deadline.
    Active roster and detail endpoints continue to hide archived agents.
    API keys default to their bound workspace and cannot select another
    workspace.

    Args:
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """List agents recoverable within the 30-day restore window

     Lists archived agents in the authenticated tenant and selected workspace
    with a non-null `purgeAfter` strictly later than the query time. Expired
    and already-purged agents are excluded. This read does not purge rows.
    Ordered by `purgeAfter` ascending (nearest deadline first), then `id`.
    Each entry includes identity/profile fields, `archivedAt`, `purgeAfter`,
    and minimal thread preview (`lastTurnAt`, `lastTurnSnippet`); no full
    turn history is returned. Pass an entry's `id` to
    `POST /v1/agents/{id}/restore` in the same workspace before its deadline.
    Active roster and detail endpoints continue to hide archived agents.
    API keys default to their bound workspace and cannot select another
    workspace.

    Args:
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            client=client,
            workspace_id=workspace_id,
        )
    ).parsed
