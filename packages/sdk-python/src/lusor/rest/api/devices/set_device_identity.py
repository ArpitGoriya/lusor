from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.device_identity_fields import DeviceIdentityFields
from ...models.error_response import ErrorResponse
from ...models.set_device_identity_response_202 import SetDeviceIdentityResponse202
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: DeviceIdentityFields,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "put",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/identity".format(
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
) -> ErrorResponse | SetDeviceIdentityResponse202 | None:
    if response.status_code == 202:
        response_202 = SetDeviceIdentityResponse202.from_dict(response.json())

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
) -> Response[ErrorResponse | SetDeviceIdentityResponse202]:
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
    body: DeviceIdentityFields,
    idempotency_key: str | Unset = UNSET,
) -> Response[ErrorResponse | SetDeviceIdentityResponse202]:
    """Set a Lusor Phone's identity

     Sets the device identity apps read: brand, manufacturer, model,
    device codename, product name, build fingerprint and Android ID.
    Only the fields sent change. Raw Android properties are refused
    (400 `identity_prop_refused`). Answers 202 with the change
    `pending`; once written (`state` `applied`, `restartQueued` true)
    **the phone restarts** to apply it, which takes a few minutes. The
    values persist across restarts and resets; set the old values again
    to undo a change.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceIdentityFields): At least one field. Text fields are 1-64 letters, digits,
            spaces or `. _ + -`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SetDeviceIdentityResponse202]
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
    body: DeviceIdentityFields,
    idempotency_key: str | Unset = UNSET,
) -> ErrorResponse | SetDeviceIdentityResponse202 | None:
    """Set a Lusor Phone's identity

     Sets the device identity apps read: brand, manufacturer, model,
    device codename, product name, build fingerprint and Android ID.
    Only the fields sent change. Raw Android properties are refused
    (400 `identity_prop_refused`). Answers 202 with the change
    `pending`; once written (`state` `applied`, `restartQueued` true)
    **the phone restarts** to apply it, which takes a few minutes. The
    values persist across restarts and resets; set the old values again
    to undo a change.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceIdentityFields): At least one field. Text fields are 1-64 letters, digits,
            spaces or `. _ + -`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SetDeviceIdentityResponse202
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
    body: DeviceIdentityFields,
    idempotency_key: str | Unset = UNSET,
) -> Response[ErrorResponse | SetDeviceIdentityResponse202]:
    """Set a Lusor Phone's identity

     Sets the device identity apps read: brand, manufacturer, model,
    device codename, product name, build fingerprint and Android ID.
    Only the fields sent change. Raw Android properties are refused
    (400 `identity_prop_refused`). Answers 202 with the change
    `pending`; once written (`state` `applied`, `restartQueued` true)
    **the phone restarts** to apply it, which takes a few minutes. The
    values persist across restarts and resets; set the old values again
    to undo a change.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceIdentityFields): At least one field. Text fields are 1-64 letters, digits,
            spaces or `. _ + -`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SetDeviceIdentityResponse202]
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
    body: DeviceIdentityFields,
    idempotency_key: str | Unset = UNSET,
) -> ErrorResponse | SetDeviceIdentityResponse202 | None:
    """Set a Lusor Phone's identity

     Sets the device identity apps read: brand, manufacturer, model,
    device codename, product name, build fingerprint and Android ID.
    Only the fields sent change. Raw Android properties are refused
    (400 `identity_prop_refused`). Answers 202 with the change
    `pending`; once written (`state` `applied`, `restartQueued` true)
    **the phone restarts** to apply it, which takes a few minutes. The
    values persist across restarts and resets; set the old values again
    to undo a change.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (str | Unset):
        body (DeviceIdentityFields): At least one field. Text fields are 1-64 letters, digits,
            spaces or `. _ + -`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SetDeviceIdentityResponse202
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
