from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.preview_email_address_add_body import PreviewEmailAddressAddBody
from ...models.preview_email_address_add_response_200 import PreviewEmailAddressAddResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    body: PreviewEmailAddressAddBody | Unset = UNSET,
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
        "url": "/v1/emails/addresses/preview",
        "params": params,
    }

    if not isinstance(body, Unset):
        _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200 | None:
    if response.status_code == 200:
        response_200 = PreviewEmailAddressAddResponse200.from_dict(response.json())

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

    if response.status_code == 403:
        response_403 = ErrorResponse.from_dict(response.json())

        return response_403

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if response.status_code == 422:
        response_422 = ErrorResponse.from_dict(response.json())

        return response_422

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: PreviewEmailAddressAddBody | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200]:
    """Preview adding an Agent Mail address

     Quotes one more address: `free: true` when it is included with the
    workspace's Lusor Phones (one each), otherwise $2/mo, prorated today.
    Nothing is charged. The quote expires after 10 minutes; confirm it
    with `POST /v1/emails/addresses`.

    With `username`, the name is checked first: taken (by any workspace,
    including a deleted address, which is never reissued) is
    `409 username_taken`; reserved or malformed is `422 username_reserved`
    / `username_invalid`. Nothing is quoted then.

    **Retries:** safe without an `Idempotency-Key`: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID | Unset):
        body (PreviewEmailAddressAddBody | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200]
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
    body: PreviewEmailAddressAddBody | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200 | None:
    """Preview adding an Agent Mail address

     Quotes one more address: `free: true` when it is included with the
    workspace's Lusor Phones (one each), otherwise $2/mo, prorated today.
    Nothing is charged. The quote expires after 10 minutes; confirm it
    with `POST /v1/emails/addresses`.

    With `username`, the name is checked first: taken (by any workspace,
    including a deleted address, which is never reissued) is
    `409 username_taken`; reserved or malformed is `422 username_reserved`
    / `username_invalid`. Nothing is quoted then.

    **Retries:** safe without an `Idempotency-Key`: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID | Unset):
        body (PreviewEmailAddressAddBody | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200
    """

    return sync_detailed(
        client=client,
        body=body,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: PreviewEmailAddressAddBody | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200]:
    """Preview adding an Agent Mail address

     Quotes one more address: `free: true` when it is included with the
    workspace's Lusor Phones (one each), otherwise $2/mo, prorated today.
    Nothing is charged. The quote expires after 10 minutes; confirm it
    with `POST /v1/emails/addresses`.

    With `username`, the name is checked first: taken (by any workspace,
    including a deleted address, which is never reissued) is
    `409 username_taken`; reserved or malformed is `422 username_reserved`
    / `username_invalid`. Nothing is quoted then.

    **Retries:** safe without an `Idempotency-Key`: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID | Unset):
        body (PreviewEmailAddressAddBody | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200]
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
    body: PreviewEmailAddressAddBody | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200 | None:
    """Preview adding an Agent Mail address

     Quotes one more address: `free: true` when it is included with the
    workspace's Lusor Phones (one each), otherwise $2/mo, prorated today.
    Nothing is charged. The quote expires after 10 minutes; confirm it
    with `POST /v1/emails/addresses`.

    With `username`, the name is checked first: taken (by any workspace,
    including a deleted address, which is never reissued) is
    `409 username_taken`; reserved or malformed is `422 username_reserved`
    / `username_invalid`. Nothing is quoted then.

    **Retries:** safe without an `Idempotency-Key`: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID | Unset):
        body (PreviewEmailAddressAddBody | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewEmailAddressAddResponse200
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
            workspace_id=workspace_id,
        )
    ).parsed
