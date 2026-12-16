from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.list_sessions_response_200 import ListSessionsResponse200
from ...models.list_sessions_status_mode import ListSessionsStatusMode
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    workspace_id: UUID | Unset = UNSET,
    device_id: str | Unset = UNSET,
    status: str | Unset = UNSET,
    statuses: str | Unset = UNSET,
    status_mode: ListSessionsStatusMode | Unset = ListSessionsStatusMode.INCLUDE,
    name_contains: str | Unset = UNSET,
    device_contains: str | Unset = UNSET,
    created_before: str | Unset = UNSET,
    created_after: str | Unset = UNSET,
    limit: int | Unset = 50,
    offset: int | Unset = 0,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params["deviceId"] = device_id

    params["status"] = status

    params["statuses"] = statuses

    json_status_mode: str | Unset = UNSET
    if not isinstance(status_mode, Unset):
        json_status_mode = status_mode.value

    params["statusMode"] = json_status_mode

    params["nameContains"] = name_contains

    params["deviceContains"] = device_contains

    params["createdBefore"] = created_before

    params["createdAfter"] = created_after

    params["limit"] = limit

    params["offset"] = offset

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/sessions",
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ValidationErrorResponse | ListSessionsResponse200 | None:
    if response.status_code == 200:
        response_200 = ListSessionsResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 400:

        def _parse_response_400(data: object) -> ErrorResponse | ValidationErrorResponse:
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                response_400_type_0 = ErrorResponse.from_dict(data)

                return response_400_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            if not isinstance(data, dict):
                raise TypeError()
            response_400_type_1 = ValidationErrorResponse.from_dict(data)

            return response_400_type_1

        response_400 = _parse_response_400(response.json())

        return response_400

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ValidationErrorResponse | ListSessionsResponse200]:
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
    device_id: str | Unset = UNSET,
    status: str | Unset = UNSET,
    statuses: str | Unset = UNSET,
    status_mode: ListSessionsStatusMode | Unset = ListSessionsStatusMode.INCLUDE,
    name_contains: str | Unset = UNSET,
    device_contains: str | Unset = UNSET,
    created_before: str | Unset = UNSET,
    created_after: str | Unset = UNSET,
    limit: int | Unset = 50,
    offset: int | Unset = 0,
) -> Response[ErrorResponse | ValidationErrorResponse | ListSessionsResponse200]:
    """List sessions

     Server-side filtering over the workspace's session history, newest
    first. `deviceId` and `status` are exact single-value matches; the
    filter parameters (`statuses`, `statusMode`,
    `nameContains`, `deviceContains`, `createdBefore`, `createdAfter`)
    are applied server-side so the result stays correct across
    `limit`/`offset` pages.

    Args:
        workspace_id (UUID | Unset):
        device_id (str | Unset):
        status (str | Unset):
        statuses (str | Unset):
        status_mode (ListSessionsStatusMode | Unset):  Default: ListSessionsStatusMode.INCLUDE.
        name_contains (str | Unset):
        device_contains (str | Unset):
        created_before (str | Unset):
        created_after (str | Unset):
        limit (int | Unset):  Default: 50.
        offset (int | Unset):  Default: 0.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ValidationErrorResponse | ListSessionsResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        status=status,
        statuses=statuses,
        status_mode=status_mode,
        name_contains=name_contains,
        device_contains=device_contains,
        created_before=created_before,
        created_after=created_after,
        limit=limit,
        offset=offset,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    device_id: str | Unset = UNSET,
    status: str | Unset = UNSET,
    statuses: str | Unset = UNSET,
    status_mode: ListSessionsStatusMode | Unset = ListSessionsStatusMode.INCLUDE,
    name_contains: str | Unset = UNSET,
    device_contains: str | Unset = UNSET,
    created_before: str | Unset = UNSET,
    created_after: str | Unset = UNSET,
    limit: int | Unset = 50,
    offset: int | Unset = 0,
) -> ErrorResponse | ValidationErrorResponse | ListSessionsResponse200 | None:
    """List sessions

     Server-side filtering over the workspace's session history, newest
    first. `deviceId` and `status` are exact single-value matches; the
    filter parameters (`statuses`, `statusMode`,
    `nameContains`, `deviceContains`, `createdBefore`, `createdAfter`)
    are applied server-side so the result stays correct across
    `limit`/`offset` pages.

    Args:
        workspace_id (UUID | Unset):
        device_id (str | Unset):
        status (str | Unset):
        statuses (str | Unset):
        status_mode (ListSessionsStatusMode | Unset):  Default: ListSessionsStatusMode.INCLUDE.
        name_contains (str | Unset):
        device_contains (str | Unset):
        created_before (str | Unset):
        created_after (str | Unset):
        limit (int | Unset):  Default: 50.
        offset (int | Unset):  Default: 0.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ValidationErrorResponse | ListSessionsResponse200
    """

    return sync_detailed(
        client=client,
        workspace_id=workspace_id,
        device_id=device_id,
        status=status,
        statuses=statuses,
        status_mode=status_mode,
        name_contains=name_contains,
        device_contains=device_contains,
        created_before=created_before,
        created_after=created_after,
        limit=limit,
        offset=offset,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    device_id: str | Unset = UNSET,
    status: str | Unset = UNSET,
    statuses: str | Unset = UNSET,
    status_mode: ListSessionsStatusMode | Unset = ListSessionsStatusMode.INCLUDE,
    name_contains: str | Unset = UNSET,
    device_contains: str | Unset = UNSET,
    created_before: str | Unset = UNSET,
    created_after: str | Unset = UNSET,
    limit: int | Unset = 50,
    offset: int | Unset = 0,
) -> Response[ErrorResponse | ValidationErrorResponse | ListSessionsResponse200]:
    """List sessions

     Server-side filtering over the workspace's session history, newest
    first. `deviceId` and `status` are exact single-value matches; the
    filter parameters (`statuses`, `statusMode`,
    `nameContains`, `deviceContains`, `createdBefore`, `createdAfter`)
    are applied server-side so the result stays correct across
    `limit`/`offset` pages.

    Args:
        workspace_id (UUID | Unset):
        device_id (str | Unset):
        status (str | Unset):
        statuses (str | Unset):
        status_mode (ListSessionsStatusMode | Unset):  Default: ListSessionsStatusMode.INCLUDE.
        name_contains (str | Unset):
        device_contains (str | Unset):
        created_before (str | Unset):
        created_after (str | Unset):
        limit (int | Unset):  Default: 50.
        offset (int | Unset):  Default: 0.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ValidationErrorResponse | ListSessionsResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        status=status,
        statuses=statuses,
        status_mode=status_mode,
        name_contains=name_contains,
        device_contains=device_contains,
        created_before=created_before,
        created_after=created_after,
        limit=limit,
        offset=offset,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    device_id: str | Unset = UNSET,
    status: str | Unset = UNSET,
    statuses: str | Unset = UNSET,
    status_mode: ListSessionsStatusMode | Unset = ListSessionsStatusMode.INCLUDE,
    name_contains: str | Unset = UNSET,
    device_contains: str | Unset = UNSET,
    created_before: str | Unset = UNSET,
    created_after: str | Unset = UNSET,
    limit: int | Unset = 50,
    offset: int | Unset = 0,
) -> ErrorResponse | ValidationErrorResponse | ListSessionsResponse200 | None:
    """List sessions

     Server-side filtering over the workspace's session history, newest
    first. `deviceId` and `status` are exact single-value matches; the
    filter parameters (`statuses`, `statusMode`,
    `nameContains`, `deviceContains`, `createdBefore`, `createdAfter`)
    are applied server-side so the result stays correct across
    `limit`/`offset` pages.

    Args:
        workspace_id (UUID | Unset):
        device_id (str | Unset):
        status (str | Unset):
        statuses (str | Unset):
        status_mode (ListSessionsStatusMode | Unset):  Default: ListSessionsStatusMode.INCLUDE.
        name_contains (str | Unset):
        device_contains (str | Unset):
        created_before (str | Unset):
        created_after (str | Unset):
        limit (int | Unset):  Default: 50.
        offset (int | Unset):  Default: 0.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ValidationErrorResponse | ListSessionsResponse200
    """

    return (
        await asyncio_detailed(
            client=client,
            workspace_id=workspace_id,
            device_id=device_id,
            status=status,
            statuses=statuses,
            status_mode=status_mode,
            name_contains=name_contains,
            device_contains=device_contains,
            created_before=created_before,
            created_after=created_after,
            limit=limit,
            offset=offset,
        )
    ).parsed
