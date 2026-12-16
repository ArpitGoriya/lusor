from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.deploy_device_response_200 import DeployDeviceResponse200
from ...models.device_change_confirm_input import DeviceChangeConfirmInput
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    *,
    body: DeviceChangeConfirmInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/deploy".format(
            workspace_id=quote(str(workspace_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 200:
        response_200 = DeployDeviceResponse200.from_dict(response.json())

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

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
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
    body: DeviceChangeConfirmInput,
) -> Response[DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Deploy the quoted Lusor Phones

     Confirms a deploy quote: the Phone plan quantity rises by the quoted
    number of phones and the quoted amount is charged to the saved card
    now. If the payment does not go through, the quantity stays
    unchanged, `paymentPending` is true and no phone is deployed;
    `payment`, when present, names the invoice to pay. Paying it, or
    completing the payment in billing management, deploys the phones.

    Each new phone appears in `GET /devices` once the payment is
    confirmed (seconds), and is ready to use once it has deployed
    (minutes).

    **Retries:** safe without an `Idempotency-Key`: a confirmed `previewId` replays its stored receipt,
    so it never charges or deploys twice.

    Args:
        workspace_id (UUID):
        body (DeviceChangeConfirmInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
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
    body: DeviceChangeConfirmInput,
) -> DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Deploy the quoted Lusor Phones

     Confirms a deploy quote: the Phone plan quantity rises by the quoted
    number of phones and the quoted amount is charged to the saved card
    now. If the payment does not go through, the quantity stays
    unchanged, `paymentPending` is true and no phone is deployed;
    `payment`, when present, names the invoice to pay. Paying it, or
    completing the payment in billing management, deploys the phones.

    Each new phone appears in `GET /devices` once the payment is
    confirmed (seconds), and is ready to use once it has deployed
    (minutes).

    **Retries:** safe without an `Idempotency-Key`: a confirmed `previewId` replays its stored receipt,
    so it never charges or deploys twice.

    Args:
        workspace_id (UUID):
        body (DeviceChangeConfirmInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse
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
    body: DeviceChangeConfirmInput,
) -> Response[DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Deploy the quoted Lusor Phones

     Confirms a deploy quote: the Phone plan quantity rises by the quoted
    number of phones and the quoted amount is charged to the saved card
    now. If the payment does not go through, the quantity stays
    unchanged, `paymentPending` is true and no phone is deployed;
    `payment`, when present, names the invoice to pay. Paying it, or
    completing the payment in billing management, deploys the phones.

    Each new phone appears in `GET /devices` once the payment is
    confirmed (seconds), and is ready to use once it has deployed
    (minutes).

    **Retries:** safe without an `Idempotency-Key`: a confirmed `previewId` replays its stored receipt,
    so it never charges or deploys twice.

    Args:
        workspace_id (UUID):
        body (DeviceChangeConfirmInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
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
    body: DeviceChangeConfirmInput,
) -> DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Deploy the quoted Lusor Phones

     Confirms a deploy quote: the Phone plan quantity rises by the quoted
    number of phones and the quoted amount is charged to the saved card
    now. If the payment does not go through, the quantity stays
    unchanged, `paymentPending` is true and no phone is deployed;
    `payment`, when present, names the invoice to pay. Paying it, or
    completing the payment in billing management, deploys the phones.

    Each new phone appears in `GET /devices` once the payment is
    confirmed (seconds), and is ready to use once it has deployed
    (minutes).

    **Retries:** safe without an `Idempotency-Key`: a confirmed `previewId` replays its stored receipt,
    so it never charges or deploys twice.

    Args:
        workspace_id (UUID):
        body (DeviceChangeConfirmInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        DeployDeviceResponse200 | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            client=client,
            body=body,
        )
    ).parsed
