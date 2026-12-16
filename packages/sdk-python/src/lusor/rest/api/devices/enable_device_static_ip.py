from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.device_static_ip_enable_input import DeviceStaticIpEnableInput
from ...models.enable_device_static_ip_response_200 import EnableDeviceStaticIpResponse200
from ...models.enable_device_static_ip_response_202 import EnableDeviceStaticIpResponse202
from ...models.error_response import ErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: DeviceStaticIpEnableInput | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/static-ip".format(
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
) -> Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = EnableDeviceStaticIpResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 202:
        response_202 = EnableDeviceStaticIpResponse202.from_dict(response.json())

        return response_202

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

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
) -> Response[Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse]:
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
    body: DeviceStaticIpEnableInput | Unset = UNSET,
) -> Response[Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse]:
    """Put a Lusor Phone on a static IP

     With no body, puts the phone on its own static IP. Each Lusor Phone
    includes one; this call does not charge the workspace. Setting it up
    can take minutes: the answer is `200` when it is active, otherwise
    `202` with an `operationId` to poll with `GET …/static-ip?operation=`.

    With `{ proxyId }`, the phone uses a Persistent IP the workspace
    already owns (`GET …/static-ip/owned`), free; the IP it used before
    lapses once no phone uses it. Answers `200`.

    To buy another Persistent IP, quote it with
    `POST /internet/persistent-ips/preview`, then confirm with
    `POST /internet/persistent-ips`. An API key may use phones in its own
    workspace; a signed-in user needs the admin role.

    **Retries:** safe within 5 minutes: a repeat answers the same operation, and a phone already on its
    static IP buys nothing.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceStaticIpEnableInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse]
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
    body: DeviceStaticIpEnableInput | Unset = UNSET,
) -> Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse | None:
    """Put a Lusor Phone on a static IP

     With no body, puts the phone on its own static IP. Each Lusor Phone
    includes one; this call does not charge the workspace. Setting it up
    can take minutes: the answer is `200` when it is active, otherwise
    `202` with an `operationId` to poll with `GET …/static-ip?operation=`.

    With `{ proxyId }`, the phone uses a Persistent IP the workspace
    already owns (`GET …/static-ip/owned`), free; the IP it used before
    lapses once no phone uses it. Answers `200`.

    To buy another Persistent IP, quote it with
    `POST /internet/persistent-ips/preview`, then confirm with
    `POST /internet/persistent-ips`. An API key may use phones in its own
    workspace; a signed-in user needs the admin role.

    **Retries:** safe within 5 minutes: a repeat answers the same operation, and a phone already on its
    static IP buys nothing.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceStaticIpEnableInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse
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
    body: DeviceStaticIpEnableInput | Unset = UNSET,
) -> Response[Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse]:
    """Put a Lusor Phone on a static IP

     With no body, puts the phone on its own static IP. Each Lusor Phone
    includes one; this call does not charge the workspace. Setting it up
    can take minutes: the answer is `200` when it is active, otherwise
    `202` with an `operationId` to poll with `GET …/static-ip?operation=`.

    With `{ proxyId }`, the phone uses a Persistent IP the workspace
    already owns (`GET …/static-ip/owned`), free; the IP it used before
    lapses once no phone uses it. Answers `200`.

    To buy another Persistent IP, quote it with
    `POST /internet/persistent-ips/preview`, then confirm with
    `POST /internet/persistent-ips`. An API key may use phones in its own
    workspace; a signed-in user needs the admin role.

    **Retries:** safe within 5 minutes: a repeat answers the same operation, and a phone already on its
    static IP buys nothing.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceStaticIpEnableInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse]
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
    body: DeviceStaticIpEnableInput | Unset = UNSET,
) -> Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse | None:
    """Put a Lusor Phone on a static IP

     With no body, puts the phone on its own static IP. Each Lusor Phone
    includes one; this call does not charge the workspace. Setting it up
    can take minutes: the answer is `200` when it is active, otherwise
    `202` with an `operationId` to poll with `GET …/static-ip?operation=`.

    With `{ proxyId }`, the phone uses a Persistent IP the workspace
    already owns (`GET …/static-ip/owned`), free; the IP it used before
    lapses once no phone uses it. Answers `200`.

    To buy another Persistent IP, quote it with
    `POST /internet/persistent-ips/preview`, then confirm with
    `POST /internet/persistent-ips`. An API key may use phones in its own
    workspace; a signed-in user needs the admin role.

    **Retries:** safe within 5 minutes: a repeat answers the same operation, and a phone already on its
    static IP buys nothing.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceStaticIpEnableInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | EnableDeviceStaticIpResponse200 | EnableDeviceStaticIpResponse202 | ErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            body=body,
        )
    ).parsed
