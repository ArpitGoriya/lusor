from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.phone_number_message_list_response import PhoneNumberMessageListResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
    sender: str | Unset = UNSET,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    params["limit"] = limit

    params["cursor"] = cursor

    params["sender"] = sender

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/numbers/{phone_number_id}/messages".format(
            workspace_id=quote(str(workspace_id), safe=""),
            phone_number_id=quote(str(phone_number_id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse | None:
    if response.status_code == 200:
        response_200 = PhoneNumberMessageListResponse.from_dict(response.json())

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
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
    sender: str | Unset = UNSET,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse]:
    """Page stored SMS messages for a workspace number

     Read-only human inbox. Returns raw stored text and codes, never parsed
    OTPs or inferred sender identities. Requires an API key bound to this
    exact workspace.
    Unknown, foreign, or malformed workspace/number IDs return opaque 404s.
    No provider polling, writes, or outbound SMS occurs.

    Ordered by received_at DESC, id DESC, including equal timestamps.
    Pass nextCursor back unchanged to load older retained history; null
    means no further rows were observed. This is not a snapshot: newly
    received messages require refreshing the first page and retention may
    remove older messages. Reset pagination when workspace, number, or
    sender changes. No total, unread count, or complete sender list is implied.
    Unknown/repeated query parameters and malformed values return 400.
    All responses use Cache-Control: no-store.

    Args:
        workspace_id (UUID):
        phone_number_id (UUID):
        limit (int | Unset):  Default: 50.
        cursor (str | Unset):
        sender (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        phone_number_id=phone_number_id,
        limit=limit,
        cursor=cursor,
        sender=sender,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
    sender: str | Unset = UNSET,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse | None:
    """Page stored SMS messages for a workspace number

     Read-only human inbox. Returns raw stored text and codes, never parsed
    OTPs or inferred sender identities. Requires an API key bound to this
    exact workspace.
    Unknown, foreign, or malformed workspace/number IDs return opaque 404s.
    No provider polling, writes, or outbound SMS occurs.

    Ordered by received_at DESC, id DESC, including equal timestamps.
    Pass nextCursor back unchanged to load older retained history; null
    means no further rows were observed. This is not a snapshot: newly
    received messages require refreshing the first page and retention may
    remove older messages. Reset pagination when workspace, number, or
    sender changes. No total, unread count, or complete sender list is implied.
    Unknown/repeated query parameters and malformed values return 400.
    All responses use Cache-Control: no-store.

    Args:
        workspace_id (UUID):
        phone_number_id (UUID):
        limit (int | Unset):  Default: 50.
        cursor (str | Unset):
        sender (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        phone_number_id=phone_number_id,
        client=client,
        limit=limit,
        cursor=cursor,
        sender=sender,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
    sender: str | Unset = UNSET,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse]:
    """Page stored SMS messages for a workspace number

     Read-only human inbox. Returns raw stored text and codes, never parsed
    OTPs or inferred sender identities. Requires an API key bound to this
    exact workspace.
    Unknown, foreign, or malformed workspace/number IDs return opaque 404s.
    No provider polling, writes, or outbound SMS occurs.

    Ordered by received_at DESC, id DESC, including equal timestamps.
    Pass nextCursor back unchanged to load older retained history; null
    means no further rows were observed. This is not a snapshot: newly
    received messages require refreshing the first page and retention may
    remove older messages. Reset pagination when workspace, number, or
    sender changes. No total, unread count, or complete sender list is implied.
    Unknown/repeated query parameters and malformed values return 400.
    All responses use Cache-Control: no-store.

    Args:
        workspace_id (UUID):
        phone_number_id (UUID):
        limit (int | Unset):  Default: 50.
        cursor (str | Unset):
        sender (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        phone_number_id=phone_number_id,
        limit=limit,
        cursor=cursor,
        sender=sender,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    limit: int | Unset = 50,
    cursor: str | Unset = UNSET,
    sender: str | Unset = UNSET,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse | None:
    """Page stored SMS messages for a workspace number

     Read-only human inbox. Returns raw stored text and codes, never parsed
    OTPs or inferred sender identities. Requires an API key bound to this
    exact workspace.
    Unknown, foreign, or malformed workspace/number IDs return opaque 404s.
    No provider polling, writes, or outbound SMS occurs.

    Ordered by received_at DESC, id DESC, including equal timestamps.
    Pass nextCursor back unchanged to load older retained history; null
    means no further rows were observed. This is not a snapshot: newly
    received messages require refreshing the first page and retention may
    remove older messages. Reset pagination when workspace, number, or
    sender changes. No total, unread count, or complete sender list is implied.
    Unknown/repeated query parameters and malformed values return 400.
    All responses use Cache-Control: no-store.

    Args:
        workspace_id (UUID):
        phone_number_id (UUID):
        limit (int | Unset):  Default: 50.
        cursor (str | Unset):
        sender (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberMessageListResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            phone_number_id=phone_number_id,
            client=client,
            limit=limit,
            cursor=cursor,
            sender=sender,
        )
    ).parsed
