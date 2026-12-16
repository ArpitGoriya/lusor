from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.device_update_input import DeviceUpdateInput
from ...models.error_response import ErrorResponse
from ...models.update_device_response_200 import UpdateDeviceResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    device_id: str,
    *,
    body: DeviceUpdateInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "patch",
        "url": "/v1/devices/{device_id}".format(
            device_id=quote(str(device_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200 | None:
    if response.status_code == 200:
        response_200 = UpdateDeviceResponse200.from_dict(response.json())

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

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: DeviceUpdateInput,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200]:
    """Rename, move, pause or choose the driver of a phone

     `{ name }` renames the phone. `{ workspaceId }` moves it to another
    workspace of the same organization. The changes in one request apply
    together: when one is refused, none is made.

    `{ paused: true }` pauses the phone on every route: tasks and
    commands on it fail with `device_paused` until `{ paused: false }`.
    `{ driver }` chooses the route Lusor drives an iPhone through (see
    `DeviceDriver`); a phone that is not an iPhone takes only `auto`
    (400 `validation_error`). `{ disabledRoutes }` replaces the set of
    iPhone connections switched off: Lusor never drives the phone over
    one of them, whatever its `driver`. A phone that is not an iPhone
    takes no `disabledRoutes`, not even `[]` (400 `validation_error`).
    The answer carries `paused`, `pausedAt`, `driver` and
    `disabledRoutes` after any of these changes.

    An API key is bound to one workspace, so it may rename its phones but
    never move one out of it (403). A signed-in user needs the admin or
    member role and access to both workspaces. A move is refused while
    the phone runs or has queued sessions (409 `device_in_use`), when the
    target workspace already has the same iPhone (409
    `device_already_in_workspace`), and when the target workspace is at
    its plan's phone limit (402).

    **Retries:** safe: renaming to the same name, pausing a paused phone, or setting the same driver or
    connections again changes nothing (`pausedAt` keeps the first pause); a repeated move answers 400
    (already in that workspace).

    Args:
        device_id (str):
        body (DeviceUpdateInput): At least one of `workspaceId`, `name`, `paused`, `driver` or
            `disabledRoutes`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200]
    """

    kwargs = _get_kwargs(
        device_id=device_id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: DeviceUpdateInput,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200 | None:
    """Rename, move, pause or choose the driver of a phone

     `{ name }` renames the phone. `{ workspaceId }` moves it to another
    workspace of the same organization. The changes in one request apply
    together: when one is refused, none is made.

    `{ paused: true }` pauses the phone on every route: tasks and
    commands on it fail with `device_paused` until `{ paused: false }`.
    `{ driver }` chooses the route Lusor drives an iPhone through (see
    `DeviceDriver`); a phone that is not an iPhone takes only `auto`
    (400 `validation_error`). `{ disabledRoutes }` replaces the set of
    iPhone connections switched off: Lusor never drives the phone over
    one of them, whatever its `driver`. A phone that is not an iPhone
    takes no `disabledRoutes`, not even `[]` (400 `validation_error`).
    The answer carries `paused`, `pausedAt`, `driver` and
    `disabledRoutes` after any of these changes.

    An API key is bound to one workspace, so it may rename its phones but
    never move one out of it (403). A signed-in user needs the admin or
    member role and access to both workspaces. A move is refused while
    the phone runs or has queued sessions (409 `device_in_use`), when the
    target workspace already has the same iPhone (409
    `device_already_in_workspace`), and when the target workspace is at
    its plan's phone limit (402).

    **Retries:** safe: renaming to the same name, pausing a paused phone, or setting the same driver or
    connections again changes nothing (`pausedAt` keeps the first pause); a repeated move answers 400
    (already in that workspace).

    Args:
        device_id (str):
        body (DeviceUpdateInput): At least one of `workspaceId`, `name`, `paused`, `driver` or
            `disabledRoutes`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200
    """

    return sync_detailed(
        device_id=device_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: DeviceUpdateInput,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200]:
    """Rename, move, pause or choose the driver of a phone

     `{ name }` renames the phone. `{ workspaceId }` moves it to another
    workspace of the same organization. The changes in one request apply
    together: when one is refused, none is made.

    `{ paused: true }` pauses the phone on every route: tasks and
    commands on it fail with `device_paused` until `{ paused: false }`.
    `{ driver }` chooses the route Lusor drives an iPhone through (see
    `DeviceDriver`); a phone that is not an iPhone takes only `auto`
    (400 `validation_error`). `{ disabledRoutes }` replaces the set of
    iPhone connections switched off: Lusor never drives the phone over
    one of them, whatever its `driver`. A phone that is not an iPhone
    takes no `disabledRoutes`, not even `[]` (400 `validation_error`).
    The answer carries `paused`, `pausedAt`, `driver` and
    `disabledRoutes` after any of these changes.

    An API key is bound to one workspace, so it may rename its phones but
    never move one out of it (403). A signed-in user needs the admin or
    member role and access to both workspaces. A move is refused while
    the phone runs or has queued sessions (409 `device_in_use`), when the
    target workspace already has the same iPhone (409
    `device_already_in_workspace`), and when the target workspace is at
    its plan's phone limit (402).

    **Retries:** safe: renaming to the same name, pausing a paused phone, or setting the same driver or
    connections again changes nothing (`pausedAt` keeps the first pause); a repeated move answers 400
    (already in that workspace).

    Args:
        device_id (str):
        body (DeviceUpdateInput): At least one of `workspaceId`, `name`, `paused`, `driver` or
            `disabledRoutes`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200]
    """

    kwargs = _get_kwargs(
        device_id=device_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: DeviceUpdateInput,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200 | None:
    """Rename, move, pause or choose the driver of a phone

     `{ name }` renames the phone. `{ workspaceId }` moves it to another
    workspace of the same organization. The changes in one request apply
    together: when one is refused, none is made.

    `{ paused: true }` pauses the phone on every route: tasks and
    commands on it fail with `device_paused` until `{ paused: false }`.
    `{ driver }` chooses the route Lusor drives an iPhone through (see
    `DeviceDriver`); a phone that is not an iPhone takes only `auto`
    (400 `validation_error`). `{ disabledRoutes }` replaces the set of
    iPhone connections switched off: Lusor never drives the phone over
    one of them, whatever its `driver`. A phone that is not an iPhone
    takes no `disabledRoutes`, not even `[]` (400 `validation_error`).
    The answer carries `paused`, `pausedAt`, `driver` and
    `disabledRoutes` after any of these changes.

    An API key is bound to one workspace, so it may rename its phones but
    never move one out of it (403). A signed-in user needs the admin or
    member role and access to both workspaces. A move is refused while
    the phone runs or has queued sessions (409 `device_in_use`), when the
    target workspace already has the same iPhone (409
    `device_already_in_workspace`), and when the target workspace is at
    its plan's phone limit (402).

    **Retries:** safe: renaming to the same name, pausing a paused phone, or setting the same driver or
    connections again changes nothing (`pausedAt` keeps the first pause); a repeated move answers 400
    (already in that workspace).

    Args:
        device_id (str):
        body (DeviceUpdateInput): At least one of `workspaceId`, `name`, `paused`, `driver` or
            `disabledRoutes`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | UpdateDeviceResponse200
    """

    return (
        await asyncio_detailed(
            device_id=device_id,
            client=client,
            body=body,
        )
    ).parsed
