from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.list_outside_app_runs_response_200 import ListOutsideAppRunsResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    thread_id: str,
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
        "url": "/v1/workspaces/{workspace_id}/outside-apps/{thread_id}/runs".format(
            workspace_id=quote(str(workspace_id), safe=""),
            thread_id=quote(str(thread_id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200 | None:
    if response.status_code == 200:
        response_200 = ListOutsideAppRunsResponse200.from_dict(response.json())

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
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    thread_id: str,
    *,
    client: AuthenticatedClient | Client,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200]:
    """Read one page of an outside app's runs

     Paged exactly like `GET /v1/agents/{id}/turns`: newest page first, `turns`
    oldest-first within a page, `nextCursor` for the next older page. Each turn
    carries `agentId` (null) and `source`.

    Args:
        workspace_id (UUID):
        thread_id (str):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        thread_id=thread_id,
        cursor=cursor,
        limit=limit,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    thread_id: str,
    *,
    client: AuthenticatedClient | Client,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200 | None:
    """Read one page of an outside app's runs

     Paged exactly like `GET /v1/agents/{id}/turns`: newest page first, `turns`
    oldest-first within a page, `nextCursor` for the next older page. Each turn
    carries `agentId` (null) and `source`.

    Args:
        workspace_id (UUID):
        thread_id (str):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200
    """

    return sync_detailed(
        workspace_id=workspace_id,
        thread_id=thread_id,
        client=client,
        cursor=cursor,
        limit=limit,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    thread_id: str,
    *,
    client: AuthenticatedClient | Client,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200]:
    """Read one page of an outside app's runs

     Paged exactly like `GET /v1/agents/{id}/turns`: newest page first, `turns`
    oldest-first within a page, `nextCursor` for the next older page. Each turn
    carries `agentId` (null) and `source`.

    Args:
        workspace_id (UUID):
        thread_id (str):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        thread_id=thread_id,
        cursor=cursor,
        limit=limit,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    thread_id: str,
    *,
    client: AuthenticatedClient | Client,
    cursor: str | Unset = UNSET,
    limit: int | Unset = 20,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200 | None:
    """Read one page of an outside app's runs

     Paged exactly like `GET /v1/agents/{id}/turns`: newest page first, `turns`
    oldest-first within a page, `nextCursor` for the next older page. Each turn
    carries `agentId` (null) and `source`.

    Args:
        workspace_id (UUID):
        thread_id (str):
        cursor (str | Unset):
        limit (int | Unset):  Default: 20.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | ListOutsideAppRunsResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            thread_id=thread_id,
            client=client,
            cursor=cursor,
            limit=limit,
        )
    ).parsed
