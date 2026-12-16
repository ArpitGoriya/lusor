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
    workspace_id: UUID,
    device_id: str,
    *,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    params["cursor"] = cursor

    params["limit"] = limit

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/activity".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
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
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Read one page of every run on a phone, from every source

     Same paging and turn shape as `GET /v1/agents/{id}/turns`. `agentId` is set
    for an agent's runs and null otherwise; `source` says what started each run.

    Args:
        workspace_id (UUID):
        device_id (str):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        cursor=cursor,
        limit=limit,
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
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Read one page of every run on a phone, from every source

     Same paging and turn shape as `GET /v1/agents/{id}/turns`. `agentId` is set
    for an agent's runs and null otherwise; `source` says what started each run.

    Args:
        workspace_id (UUID):
        device_id (str):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        cursor=cursor,
        limit=limit,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Read one page of every run on a phone, from every source

     Same paging and turn shape as `GET /v1/agents/{id}/turns`. `agentId` is set
    for an agent's runs and null otherwise; `source` says what started each run.

    Args:
        workspace_id (UUID):
        device_id (str):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        cursor=cursor,
        limit=limit,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> AgentTurnPageResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Read one page of every run on a phone, from every source

     Same paging and turn shape as `GET /v1/agents/{id}/turns`. `agentId` is set
    for an agent's runs and null otherwise; `source` says what started each run.

    Args:
        workspace_id (UUID):
        device_id (str):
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
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            cursor=cursor,
            limit=limit,
        )
    ).parsed
