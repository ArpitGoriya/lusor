from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.get_file_download_response_200 import GetFileDownloadResponse200
from ...types import UNSET, Response, Unset


def _get_kwargs(
    file_id: UUID,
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
        "url": "/v1/files/{file_id}/download".format(
            file_id=quote(str(file_id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | GetFileDownloadResponse200 | None:
    if response.status_code == 200:
        response_200 = GetFileDownloadResponse200.from_dict(response.json())

        return response_200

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
) -> Response[ErrorResponse | GetFileDownloadResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    file_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | GetFileDownloadResponse200]:
    """Get a download link for a file

     A presigned link that downloads the file's bytes for 5 minutes.
    Anyone holding the link can download the file until it expires.

    Args:
        file_id (UUID):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetFileDownloadResponse200]
    """

    kwargs = _get_kwargs(
        file_id=file_id,
        workspace_id=workspace_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    file_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | GetFileDownloadResponse200 | None:
    """Get a download link for a file

     A presigned link that downloads the file's bytes for 5 minutes.
    Anyone holding the link can download the file until it expires.

    Args:
        file_id (UUID):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetFileDownloadResponse200
    """

    return sync_detailed(
        file_id=file_id,
        client=client,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    file_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | GetFileDownloadResponse200]:
    """Get a download link for a file

     A presigned link that downloads the file's bytes for 5 minutes.
    Anyone holding the link can download the file until it expires.

    Args:
        file_id (UUID):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetFileDownloadResponse200]
    """

    kwargs = _get_kwargs(
        file_id=file_id,
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    file_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | GetFileDownloadResponse200 | None:
    """Get a download link for a file

     A presigned link that downloads the file's bytes for 5 minutes.
    Anyone holding the link can download the file until it expires.

    Args:
        file_id (UUID):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetFileDownloadResponse200
    """

    return (
        await asyncio_detailed(
            file_id=file_id,
            client=client,
            workspace_id=workspace_id,
        )
    ).parsed
