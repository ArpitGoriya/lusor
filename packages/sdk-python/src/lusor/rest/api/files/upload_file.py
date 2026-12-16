from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.upload_file_response_201 import UploadFileResponse201
from ...types import UNSET, File, Response, Unset


def _get_kwargs(
    *,
    body: File,
    workspace_id: UUID | Unset = UNSET,
    name: str,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params["name"] = name

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/files",
        "params": params,
    }

    _kwargs["content"] = body.payload
    headers["Content-Type"] = "application/octet-stream"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | UploadFileResponse201 | None:
    if response.status_code == 201:
        response_201 = UploadFileResponse201.from_dict(response.json())

        return response_201

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 403:
        response_403 = ErrorResponse.from_dict(response.json())

        return response_403

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if response.status_code == 411:
        response_411 = ErrorResponse.from_dict(response.json())

        return response_411

    if response.status_code == 413:
        response_413 = ErrorResponse.from_dict(response.json())

        return response_413

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | UploadFileResponse201]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: File,
    workspace_id: UUID | Unset = UNSET,
    name: str,
) -> Response[ErrorResponse | UploadFileResponse201]:
    """Upload a file to the workspace

     Stores the request body, as sent, as a file in the workspace's library.
    Send the raw bytes (not multipart) with a `Content-Length` header; the
    file name goes in `name`. Up to 50 MB per file. Uploaded files in a
    workspace share a storage limit (1 GB by default); a `409
    storage_quota_exceeded` answer gives `usedBytes` and `limitBytes`.
    Any content type is accepted. Downloads serve types a browser could
    render as `application/octet-stream`.

    **Retries:** not idempotent; a repeat stores a second copy.

    Args:
        workspace_id (UUID | Unset):
        name (str):
        body (File):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | UploadFileResponse201]
    """

    kwargs = _get_kwargs(
        body=body,
        workspace_id=workspace_id,
        name=name,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    body: File,
    workspace_id: UUID | Unset = UNSET,
    name: str,
) -> ErrorResponse | UploadFileResponse201 | None:
    """Upload a file to the workspace

     Stores the request body, as sent, as a file in the workspace's library.
    Send the raw bytes (not multipart) with a `Content-Length` header; the
    file name goes in `name`. Up to 50 MB per file. Uploaded files in a
    workspace share a storage limit (1 GB by default); a `409
    storage_quota_exceeded` answer gives `usedBytes` and `limitBytes`.
    Any content type is accepted. Downloads serve types a browser could
    render as `application/octet-stream`.

    **Retries:** not idempotent; a repeat stores a second copy.

    Args:
        workspace_id (UUID | Unset):
        name (str):
        body (File):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | UploadFileResponse201
    """

    return sync_detailed(
        client=client,
        body=body,
        workspace_id=workspace_id,
        name=name,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: File,
    workspace_id: UUID | Unset = UNSET,
    name: str,
) -> Response[ErrorResponse | UploadFileResponse201]:
    """Upload a file to the workspace

     Stores the request body, as sent, as a file in the workspace's library.
    Send the raw bytes (not multipart) with a `Content-Length` header; the
    file name goes in `name`. Up to 50 MB per file. Uploaded files in a
    workspace share a storage limit (1 GB by default); a `409
    storage_quota_exceeded` answer gives `usedBytes` and `limitBytes`.
    Any content type is accepted. Downloads serve types a browser could
    render as `application/octet-stream`.

    **Retries:** not idempotent; a repeat stores a second copy.

    Args:
        workspace_id (UUID | Unset):
        name (str):
        body (File):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | UploadFileResponse201]
    """

    kwargs = _get_kwargs(
        body=body,
        workspace_id=workspace_id,
        name=name,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    body: File,
    workspace_id: UUID | Unset = UNSET,
    name: str,
) -> ErrorResponse | UploadFileResponse201 | None:
    """Upload a file to the workspace

     Stores the request body, as sent, as a file in the workspace's library.
    Send the raw bytes (not multipart) with a `Content-Length` header; the
    file name goes in `name`. Up to 50 MB per file. Uploaded files in a
    workspace share a storage limit (1 GB by default); a `409
    storage_quota_exceeded` answer gives `usedBytes` and `limitBytes`.
    Any content type is accepted. Downloads serve types a browser could
    render as `application/octet-stream`.

    **Retries:** not idempotent; a repeat stores a second copy.

    Args:
        workspace_id (UUID | Unset):
        name (str):
        body (File):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | UploadFileResponse201
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
            workspace_id=workspace_id,
            name=name,
        )
    ).parsed
