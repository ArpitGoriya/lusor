from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.device_language_input import DeviceLanguageInput
from ...models.error_response import ErrorResponse
from ...models.set_device_language_response_202 import SetDeviceLanguageResponse202
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: DeviceLanguageInput,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "put",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/language".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | SetDeviceLanguageResponse202 | None:
    if response.status_code == 202:
        response_202 = SetDeviceLanguageResponse202.from_dict(response.json())

        return response_202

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
) -> Response[ErrorResponse | SetDeviceLanguageResponse202]:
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
    body: DeviceLanguageInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[ErrorResponse | SetDeviceLanguageResponse202]:
    """Set a Lusor Phone's language

     Sets the phone's system language (and optional region). Answers 202
    at once with the change `pending`; read `GET .../language` until
    `state` is `applied` or `failed`. The phone may restart to apply it.
    Refused with 409 `phone_busy` while a session or live viewer holds
    the phone or another change is being applied.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceLanguageInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SetDeviceLanguageResponse202]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
        idempotency_key=idempotency_key,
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
    body: DeviceLanguageInput,
    idempotency_key: str | Unset = UNSET,
) -> ErrorResponse | SetDeviceLanguageResponse202 | None:
    """Set a Lusor Phone's language

     Sets the phone's system language (and optional region). Answers 202
    at once with the change `pending`; read `GET .../language` until
    `state` is `applied` or `failed`. The phone may restart to apply it.
    Refused with 409 `phone_busy` while a session or live viewer holds
    the phone or another change is being applied.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceLanguageInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SetDeviceLanguageResponse202
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        body=body,
        idempotency_key=idempotency_key,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: DeviceLanguageInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[ErrorResponse | SetDeviceLanguageResponse202]:
    """Set a Lusor Phone's language

     Sets the phone's system language (and optional region). Answers 202
    at once with the change `pending`; read `GET .../language` until
    `state` is `applied` or `failed`. The phone may restart to apply it.
    Refused with 409 `phone_busy` while a session or live viewer holds
    the phone or another change is being applied.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceLanguageInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SetDeviceLanguageResponse202]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
        idempotency_key=idempotency_key,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: DeviceLanguageInput,
    idempotency_key: str | Unset = UNSET,
) -> ErrorResponse | SetDeviceLanguageResponse202 | None:
    """Set a Lusor Phone's language

     Sets the phone's system language (and optional region). Answers 202
    at once with the change `pending`; read `GET .../language` until
    `state` is `applied` or `failed`. The phone may restart to apply it.
    Refused with 409 `phone_busy` while a session or live viewer holds
    the phone or another change is being applied.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceLanguageInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SetDeviceLanguageResponse202
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            body=body,
            idempotency_key=idempotency_key,
        )
    ).parsed
