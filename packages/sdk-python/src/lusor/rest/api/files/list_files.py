from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.list_files_response_200 import ListFilesResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    workspace_id: UUID | Unset = UNSET,
    limit: int | Unset = 50,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params["limit"] = limit

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/files",
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200 | None:
    if response.status_code == 200:
        response_200 = ListFilesResponse200.from_dict(response.json())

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
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200]:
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
    limit: int | Unset = 50,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200]:
    """List the workspace's files

     Files the workspace's agents saved from its phones and files its
    members uploaded, newest first.

    Args:
        workspace_id (UUID | Unset):
        limit (int | Unset):  Default: 50.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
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
    limit: int | Unset = 50,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200 | None:
    """List the workspace's files

     Files the workspace's agents saved from its phones and files its
    members uploaded, newest first.

    Args:
        workspace_id (UUID | Unset):
        limit (int | Unset):  Default: 50.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200
    """

    return sync_detailed(
        client=client,
        workspace_id=workspace_id,
        limit=limit,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    limit: int | Unset = 50,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200]:
    """List the workspace's files

     Files the workspace's agents saved from its phones and files its
    members uploaded, newest first.

    Args:
        workspace_id (UUID | Unset):
        limit (int | Unset):  Default: 50.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        limit=limit,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    limit: int | Unset = 50,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200 | None:
    """List the workspace's files

     Files the workspace's agents saved from its phones and files its
    members uploaded, newest first.

    Args:
        workspace_id (UUID | Unset):
        limit (int | Unset):  Default: 50.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | ListFilesResponse200
    """

    return (
        await asyncio_detailed(
            client=client,
            workspace_id=workspace_id,
            limit=limit,
        )
    ).parsed
