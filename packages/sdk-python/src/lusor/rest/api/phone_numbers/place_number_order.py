from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.number_order_place_input import NumberOrderPlaceInput
from ...models.place_number_order_response_200 import PlaceNumberOrderResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    *,
    body: NumberOrderPlaceInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/number-orders".format(
            workspace_id=quote(str(workspace_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200 | None:
    if response.status_code == 200:
        response_200 = PlaceNumberOrderResponse200.from_dict(response.json())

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

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: NumberOrderPlaceInput,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200]:
    """Order the quoted phone number

     Confirms a quote: the number is bought at the quoted price, billed
    monthly to the workspace. `phase` tells what happens next:
    `fulfilling` / `fulfilled` (the number appears in
    `GET …/numbers`), or `pending-payment` with a `paymentUrl` where the
    payment must be completed in a browser. One order runs per workspace
    at a time (409 `order_open`, with its `orderId`). Follow an order
    with `GET …/number-orders/{orderId}`.

    **Retries:** safe with the same `requestId` (a UUID you generate per order): a repeat answers the
    same order and is never charged twice.

    Args:
        workspace_id (UUID):
        body (NumberOrderPlaceInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: NumberOrderPlaceInput,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200 | None:
    """Order the quoted phone number

     Confirms a quote: the number is bought at the quoted price, billed
    monthly to the workspace. `phase` tells what happens next:
    `fulfilling` / `fulfilled` (the number appears in
    `GET …/numbers`), or `pending-payment` with a `paymentUrl` where the
    payment must be completed in a browser. One order runs per workspace
    at a time (409 `order_open`, with its `orderId`). Follow an order
    with `GET …/number-orders/{orderId}`.

    **Retries:** safe with the same `requestId` (a UUID you generate per order): a repeat answers the
    same order and is never charged twice.

    Args:
        workspace_id (UUID):
        body (NumberOrderPlaceInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200
    """

    return sync_detailed(
        workspace_id=workspace_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: NumberOrderPlaceInput,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200]:
    """Order the quoted phone number

     Confirms a quote: the number is bought at the quoted price, billed
    monthly to the workspace. `phase` tells what happens next:
    `fulfilling` / `fulfilled` (the number appears in
    `GET …/numbers`), or `pending-payment` with a `paymentUrl` where the
    payment must be completed in a browser. One order runs per workspace
    at a time (409 `order_open`, with its `orderId`). Follow an order
    with `GET …/number-orders/{orderId}`.

    **Retries:** safe with the same `requestId` (a UUID you generate per order): a repeat answers the
    same order and is never charged twice.

    Args:
        workspace_id (UUID):
        body (NumberOrderPlaceInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: NumberOrderPlaceInput,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200 | None:
    """Order the quoted phone number

     Confirms a quote: the number is bought at the quoted price, billed
    monthly to the workspace. `phase` tells what happens next:
    `fulfilling` / `fulfilled` (the number appears in
    `GET …/numbers`), or `pending-payment` with a `paymentUrl` where the
    payment must be completed in a browser. One order runs per workspace
    at a time (409 `order_open`, with its `orderId`). Follow an order
    with `GET …/number-orders/{orderId}`.

    **Retries:** safe with the same `requestId` (a UUID you generate per order): a repeat answers the
    same order and is never charged twice.

    Args:
        workspace_id (UUID):
        body (NumberOrderPlaceInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PlaceNumberOrderResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            client=client,
            body=body,
        )
    ).parsed
