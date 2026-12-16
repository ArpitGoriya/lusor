from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.add_email_address_response_200 import AddEmailAddressResponse200
from ...models.email_address_add_input import EmailAddressAddInput
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    body: EmailAddressAddInput,
    workspace_id: UUID | Unset = UNSET,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/emails/addresses",
        "params": params,
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 200:
        response_200 = AddEmailAddressResponse200.from_dict(response.json())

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

    if response.status_code == 402:
        response_402 = ErrorResponse.from_dict(response.json())

        return response_402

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
) -> Response[AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: EmailAddressAddInput,
    workspace_id: UUID | Unset = UNSET,
    idempotency_key: str | Unset = UNSET,
) -> Response[AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Add an Agent Mail address

     Adds one address to the workspace. Two forms:

    * `{ "previewId": "…" }` confirms a quote from
      `POST /v1/emails/addresses/preview`. A paid address ($2/mo) is
      charged to the saved card now; an included one (one per paid Lusor
      Phone, `free: true` on the quote) is not charged.
    * `{}` adds an address included with the workspace's Lusor Phones,
      without a quote. It needs an `Idempotency-Key`. If no included
      address is left the answer is `402 inbox_payment_required`:
      preview its price instead.

    Either form may name the address's `username` (the part before the
    `@`); without one the address gets a generated name. A
    quote previewed with a `username` confirms only with that same
    `username` (otherwise `409 preview_expired`). A name taken since the
    quote is `409 username_taken` before any charge; one taken in the last
    instant is refused after the charge and the charge is reversed.

    Callers: an API key for the workspace, or a tenant administrator.

    **Retries:** safe. With a `previewId` and no `Idempotency-Key`, the
    quote itself is the request key, so a confirmed quote replays its
    stored receipt (`created: false`) and never charges twice. With a
    key, a repeat with the same key returns the same address.

    Args:
        workspace_id (UUID | Unset):
        idempotency_key (str | Unset):
        body (EmailAddressAddInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        body=body,
        workspace_id=workspace_id,
        idempotency_key=idempotency_key,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    body: EmailAddressAddInput,
    workspace_id: UUID | Unset = UNSET,
    idempotency_key: str | Unset = UNSET,
) -> AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Add an Agent Mail address

     Adds one address to the workspace. Two forms:

    * `{ "previewId": "…" }` confirms a quote from
      `POST /v1/emails/addresses/preview`. A paid address ($2/mo) is
      charged to the saved card now; an included one (one per paid Lusor
      Phone, `free: true` on the quote) is not charged.
    * `{}` adds an address included with the workspace's Lusor Phones,
      without a quote. It needs an `Idempotency-Key`. If no included
      address is left the answer is `402 inbox_payment_required`:
      preview its price instead.

    Either form may name the address's `username` (the part before the
    `@`); without one the address gets a generated name. A
    quote previewed with a `username` confirms only with that same
    `username` (otherwise `409 preview_expired`). A name taken since the
    quote is `409 username_taken` before any charge; one taken in the last
    instant is refused after the charge and the charge is reversed.

    Callers: an API key for the workspace, or a tenant administrator.

    **Retries:** safe. With a `previewId` and no `Idempotency-Key`, the
    quote itself is the request key, so a confirmed quote replays its
    stored receipt (`created: false`) and never charges twice. With a
    key, a repeat with the same key returns the same address.

    Args:
        workspace_id (UUID | Unset):
        idempotency_key (str | Unset):
        body (EmailAddressAddInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        client=client,
        body=body,
        workspace_id=workspace_id,
        idempotency_key=idempotency_key,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: EmailAddressAddInput,
    workspace_id: UUID | Unset = UNSET,
    idempotency_key: str | Unset = UNSET,
) -> Response[AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Add an Agent Mail address

     Adds one address to the workspace. Two forms:

    * `{ "previewId": "…" }` confirms a quote from
      `POST /v1/emails/addresses/preview`. A paid address ($2/mo) is
      charged to the saved card now; an included one (one per paid Lusor
      Phone, `free: true` on the quote) is not charged.
    * `{}` adds an address included with the workspace's Lusor Phones,
      without a quote. It needs an `Idempotency-Key`. If no included
      address is left the answer is `402 inbox_payment_required`:
      preview its price instead.

    Either form may name the address's `username` (the part before the
    `@`); without one the address gets a generated name. A
    quote previewed with a `username` confirms only with that same
    `username` (otherwise `409 preview_expired`). A name taken since the
    quote is `409 username_taken` before any charge; one taken in the last
    instant is refused after the charge and the charge is reversed.

    Callers: an API key for the workspace, or a tenant administrator.

    **Retries:** safe. With a `previewId` and no `Idempotency-Key`, the
    quote itself is the request key, so a confirmed quote replays its
    stored receipt (`created: false`) and never charges twice. With a
    key, a repeat with the same key returns the same address.

    Args:
        workspace_id (UUID | Unset):
        idempotency_key (str | Unset):
        body (EmailAddressAddInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        body=body,
        workspace_id=workspace_id,
        idempotency_key=idempotency_key,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    body: EmailAddressAddInput,
    workspace_id: UUID | Unset = UNSET,
    idempotency_key: str | Unset = UNSET,
) -> AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Add an Agent Mail address

     Adds one address to the workspace. Two forms:

    * `{ "previewId": "…" }` confirms a quote from
      `POST /v1/emails/addresses/preview`. A paid address ($2/mo) is
      charged to the saved card now; an included one (one per paid Lusor
      Phone, `free: true` on the quote) is not charged.
    * `{}` adds an address included with the workspace's Lusor Phones,
      without a quote. It needs an `Idempotency-Key`. If no included
      address is left the answer is `402 inbox_payment_required`:
      preview its price instead.

    Either form may name the address's `username` (the part before the
    `@`); without one the address gets a generated name. A
    quote previewed with a `username` confirms only with that same
    `username` (otherwise `409 preview_expired`). A name taken since the
    quote is `409 username_taken` before any charge; one taken in the last
    instant is refused after the charge and the charge is reversed.

    Callers: an API key for the workspace, or a tenant administrator.

    **Retries:** safe. With a `previewId` and no `Idempotency-Key`, the
    quote itself is the request key, so a confirmed quote replays its
    stored receipt (`created: false`) and never charges twice. With a
    key, a repeat with the same key returns the same address.

    Args:
        workspace_id (UUID | Unset):
        idempotency_key (str | Unset):
        body (EmailAddressAddInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AddEmailAddressResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
            workspace_id=workspace_id,
            idempotency_key=idempotency_key,
        )
    ).parsed
