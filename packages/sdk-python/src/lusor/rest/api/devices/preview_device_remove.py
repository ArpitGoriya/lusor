from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.preview_device_remove_body import PreviewDeviceRemoveBody
from ...models.preview_device_remove_response_200 import PreviewDeviceRemoveResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: PreviewDeviceRemoveBody | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/remove/preview".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    if not isinstance(body, Unset):
        _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200 | None:
    if response.status_code == 200:
        response_200 = PreviewDeviceRemoveResponse200.from_dict(response.json())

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
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: PreviewDeviceRemoveBody | Unset = UNSET,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200]:
    """Preview removing a Lusor Phone

     Quotes removing this Lusor Phone from the Phone plan. The plan
    quantity falls by one and the unused rest of the current period is
    credited to the account balance, applied to the next invoice.
    Removing a sole-item, 1-of-1 paid Cloud iPhone succeeds in preview
    with `totalAtRenewal: 0`. Nothing changes yet. The quote expires
    after 10 minutes; confirm it with `POST /devices/{deviceId}/remove`.

    Refused with 409 `device_busy` while a session, live view, or
    maintenance operation holds the phone. For Cloud Android, the last
    phone on the plan is refused with 409 `last_phone`; cancel the plan
    in billing management instead. Comped `billingExempt` Cloud iPhones
    are refused with 409 `billing_exempt`.

    **Retries:** safe without an `Idempotency-Key`: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (PreviewDeviceRemoveBody | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: PreviewDeviceRemoveBody | Unset = UNSET,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200 | None:
    """Preview removing a Lusor Phone

     Quotes removing this Lusor Phone from the Phone plan. The plan
    quantity falls by one and the unused rest of the current period is
    credited to the account balance, applied to the next invoice.
    Removing a sole-item, 1-of-1 paid Cloud iPhone succeeds in preview
    with `totalAtRenewal: 0`. Nothing changes yet. The quote expires
    after 10 minutes; confirm it with `POST /devices/{deviceId}/remove`.

    Refused with 409 `device_busy` while a session, live view, or
    maintenance operation holds the phone. For Cloud Android, the last
    phone on the plan is refused with 409 `last_phone`; cancel the plan
    in billing management instead. Comped `billingExempt` Cloud iPhones
    are refused with 409 `billing_exempt`.

    **Retries:** safe without an `Idempotency-Key`: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (PreviewDeviceRemoveBody | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: PreviewDeviceRemoveBody | Unset = UNSET,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200]:
    """Preview removing a Lusor Phone

     Quotes removing this Lusor Phone from the Phone plan. The plan
    quantity falls by one and the unused rest of the current period is
    credited to the account balance, applied to the next invoice.
    Removing a sole-item, 1-of-1 paid Cloud iPhone succeeds in preview
    with `totalAtRenewal: 0`. Nothing changes yet. The quote expires
    after 10 minutes; confirm it with `POST /devices/{deviceId}/remove`.

    Refused with 409 `device_busy` while a session, live view, or
    maintenance operation holds the phone. For Cloud Android, the last
    phone on the plan is refused with 409 `last_phone`; cancel the plan
    in billing management instead. Comped `billingExempt` Cloud iPhones
    are refused with 409 `billing_exempt`.

    **Retries:** safe without an `Idempotency-Key`: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (PreviewDeviceRemoveBody | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: PreviewDeviceRemoveBody | Unset = UNSET,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200 | None:
    """Preview removing a Lusor Phone

     Quotes removing this Lusor Phone from the Phone plan. The plan
    quantity falls by one and the unused rest of the current period is
    credited to the account balance, applied to the next invoice.
    Removing a sole-item, 1-of-1 paid Cloud iPhone succeeds in preview
    with `totalAtRenewal: 0`. Nothing changes yet. The quote expires
    after 10 minutes; confirm it with `POST /devices/{deviceId}/remove`.

    Refused with 409 `device_busy` while a session, live view, or
    maintenance operation holds the phone. For Cloud Android, the last
    phone on the plan is refused with 409 `last_phone`; cancel the plan
    in billing management instead. Comped `billingExempt` Cloud iPhones
    are refused with 409 `billing_exempt`.

    **Retries:** safe without an `Idempotency-Key`: a preview only quotes, it changes nothing.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (PreviewDeviceRemoveBody | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PreviewDeviceRemoveResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            body=body,
        )
    ).parsed
