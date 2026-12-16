from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_turn_page_response import AgentTurnPageResponse
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: UUID,
    *,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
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
        "url": "/v1/agents/{id}/turns".format(
            id=quote(str(id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 200:
        response_200 = AgentTurnPageResponse.from_dict(response.json())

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
) -> Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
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
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Read one older page of an agent's turn history

     Cursor (keyset) pagination over the stable `(created_at, id)` session
    ordering, walking BACKWARDS from newest to oldest. Offsets are not
    supported on purpose: a turn arriving mid-scroll shifts every offset
    by one, so consecutive offset pages both duplicate and drop rows.

    The page unit is the session row, not the turn. A session bundles its
    markers and events, so a turn is never split across a page boundary;
    the turn count per page is therefore normally `limit` but can exceed
    it for older rows carrying several markers.

    Omitting `cursor` returns the newest page. `turns` is oldest-first,
    so a client prepends the array verbatim. `nextCursor` is null once
    history is exhausted.

    Args:
        id (UUID):
        workspace_id (UUID | Unset):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        workspace_id=workspace_id,
        cursor=cursor,
        limit=limit,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Read one older page of an agent's turn history

     Cursor (keyset) pagination over the stable `(created_at, id)` session
    ordering, walking BACKWARDS from newest to oldest. Offsets are not
    supported on purpose: a turn arriving mid-scroll shifts every offset
    by one, so consecutive offset pages both duplicate and drop rows.

    The page unit is the session row, not the turn. A session bundles its
    markers and events, so a turn is never split across a page boundary;
    the turn count per page is therefore normally `limit` but can exceed
    it for older rows carrying several markers.

    Omitting `cursor` returns the newest page. `turns` is oldest-first,
    so a client prepends the array verbatim. `nextCursor` is null once
    history is exhausted.

    Args:
        id (UUID):
        workspace_id (UUID | Unset):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        id=id,
        client=client,
        workspace_id=workspace_id,
        cursor=cursor,
        limit=limit,
    ).parsed


async def asyncio_detailed(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Read one older page of an agent's turn history

     Cursor (keyset) pagination over the stable `(created_at, id)` session
    ordering, walking BACKWARDS from newest to oldest. Offsets are not
    supported on purpose: a turn arriving mid-scroll shifts every offset
    by one, so consecutive offset pages both duplicate and drop rows.

    The page unit is the session row, not the turn. A session bundles its
    markers and events, so a turn is never split across a page boundary;
    the turn count per page is therefore normally `limit` but can exceed
    it for older rows carrying several markers.

    Omitting `cursor` returns the newest page. `turns` is oldest-first,
    so a client prepends the array verbatim. `nextCursor` is null once
    history is exhausted.

    Args:
        id (UUID):
        workspace_id (UUID | Unset):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        workspace_id=workspace_id,
        cursor=cursor,
        limit=limit,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Read one older page of an agent's turn history

     Cursor (keyset) pagination over the stable `(created_at, id)` session
    ordering, walking BACKWARDS from newest to oldest. Offsets are not
    supported on purpose: a turn arriving mid-scroll shifts every offset
    by one, so consecutive offset pages both duplicate and drop rows.

    The page unit is the session row, not the turn. A session bundles its
    markers and events, so a turn is never split across a page boundary;
    the turn count per page is therefore normally `limit` but can exceed
    it for older rows carrying several markers.

    Omitting `cursor` returns the newest page. `turns` is oldest-first,
    so a client prepends the array verbatim. `nextCursor` is null once
    history is exhausted.

    Args:
        id (UUID):
        workspace_id (UUID | Unset):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            workspace_id=workspace_id,
            cursor=cursor,
            limit=limit,
        )
    ).parsed
