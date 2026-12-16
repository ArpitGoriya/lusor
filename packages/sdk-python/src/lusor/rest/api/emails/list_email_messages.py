from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.email_message_list_response import EmailMessageListResponse
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    workspace_id: UUID | Unset = UNSET,
    address_id: UUID,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    json_address_id = str(address_id)
    params["addressId"] = json_address_id

    params["limit"] = limit

    params["cursor"] = cursor

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/emails/messages",
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 200:
        response_200 = EmailMessageListResponse.from_dict(response.json())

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
) -> Response[EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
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
    address_id: UUID,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
) -> Response[EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Page stored inbound mail for a workspace address

     Read-only human inbox. Returns stored sender fields, subject, and the
    raw plain-text body — never parsed codes, executed HTML, or remotely
    fetched assets. The address is resolved inside the caller's workspace:
    an absent, repeated, foreign, or malformed addressId returns the same
    opaque 404 and never another workspace's mail.

    Ordered by received_at DESC, id DESC, including equal timestamps.
    Pass nextCursor back unchanged to load older retained mail; null means
    no further rows were observed. This is not a snapshot: newly received
    mail requires refreshing the first page, and stored retention — not
    this API — is what removes older messages. Expiry is enforced against
    the database clock, so a message past its stored retention window is
    never returned. Reset pagination when the
    workspace or address changes. No total, unread count, or complete
    sender list is implied.

    `workspaceId` is resolved before this endpoint's own validation and
    is optional for an API key, which is bound to its workspace. A request that
    resolves no workspace at all returns 400; a workspace UUID that does
    not exist, or that the caller cannot access, returns an opaque 404.
    Unknown or repeated `limit`/`cursor` values, and any other unknown
    query parameter, return 400 — `addressId` is governed by the 404 rule
    above, not this one. All responses use Cache-Control: no-store.

    Args:
        workspace_id (UUID | Unset):
        address_id (UUID):
        limit (int | Unset):  Default: 50.
        cursor (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        address_id=address_id,
        limit=limit,
        cursor=cursor,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    address_id: UUID,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
) -> EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Page stored inbound mail for a workspace address

     Read-only human inbox. Returns stored sender fields, subject, and the
    raw plain-text body — never parsed codes, executed HTML, or remotely
    fetched assets. The address is resolved inside the caller's workspace:
    an absent, repeated, foreign, or malformed addressId returns the same
    opaque 404 and never another workspace's mail.

    Ordered by received_at DESC, id DESC, including equal timestamps.
    Pass nextCursor back unchanged to load older retained mail; null means
    no further rows were observed. This is not a snapshot: newly received
    mail requires refreshing the first page, and stored retention — not
    this API — is what removes older messages. Expiry is enforced against
    the database clock, so a message past its stored retention window is
    never returned. Reset pagination when the
    workspace or address changes. No total, unread count, or complete
    sender list is implied.

    `workspaceId` is resolved before this endpoint's own validation and
    is optional for an API key, which is bound to its workspace. A request that
    resolves no workspace at all returns 400; a workspace UUID that does
    not exist, or that the caller cannot access, returns an opaque 404.
    Unknown or repeated `limit`/`cursor` values, and any other unknown
    query parameter, return 400 — `addressId` is governed by the 404 rule
    above, not this one. All responses use Cache-Control: no-store.

    Args:
        workspace_id (UUID | Unset):
        address_id (UUID):
        limit (int | Unset):  Default: 50.
        cursor (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        client=client,
        workspace_id=workspace_id,
        address_id=address_id,
        limit=limit,
        cursor=cursor,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    address_id: UUID,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
) -> Response[EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Page stored inbound mail for a workspace address

     Read-only human inbox. Returns stored sender fields, subject, and the
    raw plain-text body — never parsed codes, executed HTML, or remotely
    fetched assets. The address is resolved inside the caller's workspace:
    an absent, repeated, foreign, or malformed addressId returns the same
    opaque 404 and never another workspace's mail.

    Ordered by received_at DESC, id DESC, including equal timestamps.
    Pass nextCursor back unchanged to load older retained mail; null means
    no further rows were observed. This is not a snapshot: newly received
    mail requires refreshing the first page, and stored retention — not
    this API — is what removes older messages. Expiry is enforced against
    the database clock, so a message past its stored retention window is
    never returned. Reset pagination when the
    workspace or address changes. No total, unread count, or complete
    sender list is implied.

    `workspaceId` is resolved before this endpoint's own validation and
    is optional for an API key, which is bound to its workspace. A request that
    resolves no workspace at all returns 400; a workspace UUID that does
    not exist, or that the caller cannot access, returns an opaque 404.
    Unknown or repeated `limit`/`cursor` values, and any other unknown
    query parameter, return 400 — `addressId` is governed by the 404 rule
    above, not this one. All responses use Cache-Control: no-store.

    Args:
        workspace_id (UUID | Unset):
        address_id (UUID):
        limit (int | Unset):  Default: 50.
        cursor (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        address_id=address_id,
        limit=limit,
        cursor=cursor,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    address_id: UUID,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
) -> EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Page stored inbound mail for a workspace address

     Read-only human inbox. Returns stored sender fields, subject, and the
    raw plain-text body — never parsed codes, executed HTML, or remotely
    fetched assets. The address is resolved inside the caller's workspace:
    an absent, repeated, foreign, or malformed addressId returns the same
    opaque 404 and never another workspace's mail.

    Ordered by received_at DESC, id DESC, including equal timestamps.
    Pass nextCursor back unchanged to load older retained mail; null means
    no further rows were observed. This is not a snapshot: newly received
    mail requires refreshing the first page, and stored retention — not
    this API — is what removes older messages. Expiry is enforced against
    the database clock, so a message past its stored retention window is
    never returned. Reset pagination when the
    workspace or address changes. No total, unread count, or complete
    sender list is implied.

    `workspaceId` is resolved before this endpoint's own validation and
    is optional for an API key, which is bound to its workspace. A request that
    resolves no workspace at all returns 400; a workspace UUID that does
    not exist, or that the caller cannot access, returns an opaque 404.
    Unknown or repeated `limit`/`cursor` values, and any other unknown
    query parameter, return 400 — `addressId` is governed by the 404 rule
    above, not this one. All responses use Cache-Control: no-store.

    Args:
        workspace_id (UUID | Unset):
        address_id (UUID):
        limit (int | Unset):  Default: 50.
        cursor (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        EmailMessageListResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            client=client,
            workspace_id=workspace_id,
            address_id=address_id,
            limit=limit,
            cursor=cursor,
        )
    ).parsed
