from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.persistent_ip_preview_input import PersistentIpPreviewInput
from ...models.preview_persistent_ip_response_200 import PreviewPersistentIpResponse200
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    body: PersistentIpPreviewInput,
    workspace_id: UUID | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/internet/persistent-ips/preview",
        "params": params,
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | PreviewPersistentIpResponse200 | None:
    if response.status_code == 200:
        response_200 = PreviewPersistentIpResponse200.from_dict(response.json())

        return response_200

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

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | PreviewPersistentIpResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: PersistentIpPreviewInput,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | PreviewPersistentIpResponse200]:
    """Quote buying a Persistent IP

     Quotes one more Persistent IP in `country` (`GET /internet/locations`
    `persistent`) on the workspace's Lusor Phone plan. One IP per paid
    Lusor Phone is included (`free: true`, nothing billed); any other is
    billed monthly from today, prorated (`dueToday`, `totalAtRenewal`,
    USD cents). Nothing is charged. The quote expires at `expiresAt`
    (Unix seconds); confirm it with `POST /internet/persistent-ips`.

    The workspace is the API key's own (or `?workspaceId=`). A signed-in
    user needs the admin role.

    **Retries:** safe: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID | Unset):
        body (PersistentIpPreviewInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | PreviewPersistentIpResponse200]
    """

    kwargs = _get_kwargs(
        body=body,
        workspace_id=workspace_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    body: PersistentIpPreviewInput,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | PreviewPersistentIpResponse200 | None:
    """Quote buying a Persistent IP

     Quotes one more Persistent IP in `country` (`GET /internet/locations`
    `persistent`) on the workspace's Lusor Phone plan. One IP per paid
    Lusor Phone is included (`free: true`, nothing billed); any other is
    billed monthly from today, prorated (`dueToday`, `totalAtRenewal`,
    USD cents). Nothing is charged. The quote expires at `expiresAt`
    (Unix seconds); confirm it with `POST /internet/persistent-ips`.

    The workspace is the API key's own (or `?workspaceId=`). A signed-in
    user needs the admin role.

    **Retries:** safe: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID | Unset):
        body (PersistentIpPreviewInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | PreviewPersistentIpResponse200
    """

    return sync_detailed(
        client=client,
        body=body,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: PersistentIpPreviewInput,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | PreviewPersistentIpResponse200]:
    """Quote buying a Persistent IP

     Quotes one more Persistent IP in `country` (`GET /internet/locations`
    `persistent`) on the workspace's Lusor Phone plan. One IP per paid
    Lusor Phone is included (`free: true`, nothing billed); any other is
    billed monthly from today, prorated (`dueToday`, `totalAtRenewal`,
    USD cents). Nothing is charged. The quote expires at `expiresAt`
    (Unix seconds); confirm it with `POST /internet/persistent-ips`.

    The workspace is the API key's own (or `?workspaceId=`). A signed-in
    user needs the admin role.

    **Retries:** safe: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID | Unset):
        body (PersistentIpPreviewInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | PreviewPersistentIpResponse200]
    """

    kwargs = _get_kwargs(
        body=body,
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    body: PersistentIpPreviewInput,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | PreviewPersistentIpResponse200 | None:
    """Quote buying a Persistent IP

     Quotes one more Persistent IP in `country` (`GET /internet/locations`
    `persistent`) on the workspace's Lusor Phone plan. One IP per paid
    Lusor Phone is included (`free: true`, nothing billed); any other is
    billed monthly from today, prorated (`dueToday`, `totalAtRenewal`,
    USD cents). Nothing is charged. The quote expires at `expiresAt`
    (Unix seconds); confirm it with `POST /internet/persistent-ips`.

    The workspace is the API key's own (or `?workspaceId=`). A signed-in
    user needs the admin role.

    **Retries:** safe: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID | Unset):
        body (PersistentIpPreviewInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | PreviewPersistentIpResponse200
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
            workspace_id=workspace_id,
        )
    ).parsed
