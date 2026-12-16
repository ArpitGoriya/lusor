from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.device_ip_rotation_input import DeviceIpRotationInput
from ...models.error_response import ErrorResponse
from ...models.set_device_ip_rotation_response_200 import SetDeviceIpRotationResponse200
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: DeviceIpRotationInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "put",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/internet-location/rotation".format(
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
) -> Busy | ErrorResponse | SetDeviceIpRotationResponse200 | None:
    if response.status_code == 200:
        response_200 = SetDeviceIpRotationResponse200.from_dict(response.json())

        return response_200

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

    if response.status_code == 429:
        response_429 = Busy.from_dict(response.json())

        return response_429

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[Busy | ErrorResponse | SetDeviceIpRotationResponse200]:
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
    body: DeviceIpRotationInput,
) -> Response[Busy | ErrorResponse | SetDeviceIpRotationResponse200]:
    """Set how often a Lusor Phone takes a new IP

     Sets the interval at which the phone takes a new IP on rotating
    Lusor Internet: `300`, `900`, `3600`, `21600` or `86400` seconds,
    or `null` for only when you ask (`POST …/internet-location/rotate`).
    The countdown to the next change starts now. A change due while a
    run is using the phone waits for the run to end. The IP can still
    change sooner if the exit drops.

    A phone on its Persistent IP or on your own proxy is refused with
    `409`. An API key may change phones in its own workspace; a
    signed-in user needs the admin or member role.

    **Retries:** safe: a repeat sets the same interval and starts its
    countdown again.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceIpRotationInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | SetDeviceIpRotationResponse200]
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
    body: DeviceIpRotationInput,
) -> Busy | ErrorResponse | SetDeviceIpRotationResponse200 | None:
    """Set how often a Lusor Phone takes a new IP

     Sets the interval at which the phone takes a new IP on rotating
    Lusor Internet: `300`, `900`, `3600`, `21600` or `86400` seconds,
    or `null` for only when you ask (`POST …/internet-location/rotate`).
    The countdown to the next change starts now. A change due while a
    run is using the phone waits for the run to end. The IP can still
    change sooner if the exit drops.

    A phone on its Persistent IP or on your own proxy is refused with
    `409`. An API key may change phones in its own workspace; a
    signed-in user needs the admin or member role.

    **Retries:** safe: a repeat sets the same interval and starts its
    countdown again.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceIpRotationInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | SetDeviceIpRotationResponse200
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
    body: DeviceIpRotationInput,
) -> Response[Busy | ErrorResponse | SetDeviceIpRotationResponse200]:
    """Set how often a Lusor Phone takes a new IP

     Sets the interval at which the phone takes a new IP on rotating
    Lusor Internet: `300`, `900`, `3600`, `21600` or `86400` seconds,
    or `null` for only when you ask (`POST …/internet-location/rotate`).
    The countdown to the next change starts now. A change due while a
    run is using the phone waits for the run to end. The IP can still
    change sooner if the exit drops.

    A phone on its Persistent IP or on your own proxy is refused with
    `409`. An API key may change phones in its own workspace; a
    signed-in user needs the admin or member role.

    **Retries:** safe: a repeat sets the same interval and starts its
    countdown again.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceIpRotationInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | SetDeviceIpRotationResponse200]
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
    body: DeviceIpRotationInput,
) -> Busy | ErrorResponse | SetDeviceIpRotationResponse200 | None:
    """Set how often a Lusor Phone takes a new IP

     Sets the interval at which the phone takes a new IP on rotating
    Lusor Internet: `300`, `900`, `3600`, `21600` or `86400` seconds,
    or `null` for only when you ask (`POST …/internet-location/rotate`).
    The countdown to the next change starts now. A change due while a
    run is using the phone waits for the run to end. The IP can still
    change sooner if the exit drops.

    A phone on its Persistent IP or on your own proxy is refused with
    `409`. An API key may change phones in its own workspace; a
    signed-in user needs the admin or member role.

    **Retries:** safe: a repeat sets the same interval and starts its
    countdown again.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceIpRotationInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | SetDeviceIpRotationResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            body=body,
        )
    ).parsed
