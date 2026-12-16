from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.device_internet_location_input import DeviceInternetLocationInput
from ...models.error_response import ErrorResponse
from ...models.set_device_internet_location_response_200 import SetDeviceInternetLocationResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: DeviceInternetLocationInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "put",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/internet-location".format(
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
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200 | None:
    if response.status_code == 200:
        response_200 = SetDeviceInternetLocationResponse200.from_dict(response.json())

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
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200]:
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
    body: DeviceInternetLocationInput,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200]:
    """Change a Lusor Phone's Internet exit country

     Moves the phone's Internet exit to `country` (ISO 3166-1 alpha-2,
    one of `GET /internet/locations` `rotating`), and optionally its
    `network` (`home` or `mobile`; omit it to keep the current one),
    `state`, `city` and network operator (`asn`). `country`, `state` and
    `city` are trimmed and lowercased. A change gives a routed phone a
    new IP, and its GPS location follows unless one was set with
    `PUT …/geo`. Not billed.

    `state` and `city` pin the exit to a place, on either network: place
    names in lowercase letters only, for example `washington` and
    `seattle`, or `bavaria` and `munich`. A place the residential route
    doesn't serve is refused with 400 `state_unavailable` or
    `city_unavailable`. Omit both to
    keep the phone's state and city while the country stays the same; a
    new country clears them. Sending either one sets both, and the one
    you omit becomes null: `state` alone clears the city, and
    `city: null` alone clears both. A city name needs a `state`.

    `asn` pins the exit to one network operator by its AS number, any
    integer from 1 to 4294967295, on Home or Mobile: for example `7922`
    (Comcast) on Home or `21928` (T-Mobile) on Mobile. It never changes
    `network`. If that operator has no exit in the chosen place, the
    phone has no internet until you change or clear it. `null` clears it.
    Omit `asn` to keep it while the country and network stay the same; a
    new country or network clears it unless you send it again.

    A change of a phone's active Lusor Internet route that leaves it
    pinned to both a `city` and an `asn` waits up to 60 seconds for the
    phone's new exit before it answers, and answers as soon as the exit
    arrives. If the phone's exit reads succeed and find none in that time,
    the location is still saved and never switched back, and the answer
    carries `warning` with `code` `no_exit`: that operator likely has no
    exit in that city right now. Change the location or clear `asn` to get
    the phone online. A request for the location the phone already has,
    an answer with `applied` `pending`, a phone on your own proxy and a
    phone whose route can't be read answer without a wait or a warning.
    An exit read that fails during the wait ends it there, without a
    warning.

    A phone on its static IP answers 409 `persistent_ip_active`: take it
    off with `DELETE …/static-ip` first. An API key may change phones in
    its own workspace; a signed-in user needs the admin or member role.

    **Retries:** safe: sending the location the phone already has changes nothing (`changed: false`).

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceInternetLocationInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200]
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
    body: DeviceInternetLocationInput,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200 | None:
    """Change a Lusor Phone's Internet exit country

     Moves the phone's Internet exit to `country` (ISO 3166-1 alpha-2,
    one of `GET /internet/locations` `rotating`), and optionally its
    `network` (`home` or `mobile`; omit it to keep the current one),
    `state`, `city` and network operator (`asn`). `country`, `state` and
    `city` are trimmed and lowercased. A change gives a routed phone a
    new IP, and its GPS location follows unless one was set with
    `PUT …/geo`. Not billed.

    `state` and `city` pin the exit to a place, on either network: place
    names in lowercase letters only, for example `washington` and
    `seattle`, or `bavaria` and `munich`. A place the residential route
    doesn't serve is refused with 400 `state_unavailable` or
    `city_unavailable`. Omit both to
    keep the phone's state and city while the country stays the same; a
    new country clears them. Sending either one sets both, and the one
    you omit becomes null: `state` alone clears the city, and
    `city: null` alone clears both. A city name needs a `state`.

    `asn` pins the exit to one network operator by its AS number, any
    integer from 1 to 4294967295, on Home or Mobile: for example `7922`
    (Comcast) on Home or `21928` (T-Mobile) on Mobile. It never changes
    `network`. If that operator has no exit in the chosen place, the
    phone has no internet until you change or clear it. `null` clears it.
    Omit `asn` to keep it while the country and network stay the same; a
    new country or network clears it unless you send it again.

    A change of a phone's active Lusor Internet route that leaves it
    pinned to both a `city` and an `asn` waits up to 60 seconds for the
    phone's new exit before it answers, and answers as soon as the exit
    arrives. If the phone's exit reads succeed and find none in that time,
    the location is still saved and never switched back, and the answer
    carries `warning` with `code` `no_exit`: that operator likely has no
    exit in that city right now. Change the location or clear `asn` to get
    the phone online. A request for the location the phone already has,
    an answer with `applied` `pending`, a phone on your own proxy and a
    phone whose route can't be read answer without a wait or a warning.
    An exit read that fails during the wait ends it there, without a
    warning.

    A phone on its static IP answers 409 `persistent_ip_active`: take it
    off with `DELETE …/static-ip` first. An API key may change phones in
    its own workspace; a signed-in user needs the admin or member role.

    **Retries:** safe: sending the location the phone already has changes nothing (`changed: false`).

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceInternetLocationInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200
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
    body: DeviceInternetLocationInput,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200]:
    """Change a Lusor Phone's Internet exit country

     Moves the phone's Internet exit to `country` (ISO 3166-1 alpha-2,
    one of `GET /internet/locations` `rotating`), and optionally its
    `network` (`home` or `mobile`; omit it to keep the current one),
    `state`, `city` and network operator (`asn`). `country`, `state` and
    `city` are trimmed and lowercased. A change gives a routed phone a
    new IP, and its GPS location follows unless one was set with
    `PUT …/geo`. Not billed.

    `state` and `city` pin the exit to a place, on either network: place
    names in lowercase letters only, for example `washington` and
    `seattle`, or `bavaria` and `munich`. A place the residential route
    doesn't serve is refused with 400 `state_unavailable` or
    `city_unavailable`. Omit both to
    keep the phone's state and city while the country stays the same; a
    new country clears them. Sending either one sets both, and the one
    you omit becomes null: `state` alone clears the city, and
    `city: null` alone clears both. A city name needs a `state`.

    `asn` pins the exit to one network operator by its AS number, any
    integer from 1 to 4294967295, on Home or Mobile: for example `7922`
    (Comcast) on Home or `21928` (T-Mobile) on Mobile. It never changes
    `network`. If that operator has no exit in the chosen place, the
    phone has no internet until you change or clear it. `null` clears it.
    Omit `asn` to keep it while the country and network stay the same; a
    new country or network clears it unless you send it again.

    A change of a phone's active Lusor Internet route that leaves it
    pinned to both a `city` and an `asn` waits up to 60 seconds for the
    phone's new exit before it answers, and answers as soon as the exit
    arrives. If the phone's exit reads succeed and find none in that time,
    the location is still saved and never switched back, and the answer
    carries `warning` with `code` `no_exit`: that operator likely has no
    exit in that city right now. Change the location or clear `asn` to get
    the phone online. A request for the location the phone already has,
    an answer with `applied` `pending`, a phone on your own proxy and a
    phone whose route can't be read answer without a wait or a warning.
    An exit read that fails during the wait ends it there, without a
    warning.

    A phone on its static IP answers 409 `persistent_ip_active`: take it
    off with `DELETE …/static-ip` first. An API key may change phones in
    its own workspace; a signed-in user needs the admin or member role.

    **Retries:** safe: sending the location the phone already has changes nothing (`changed: false`).

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceInternetLocationInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200]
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
    body: DeviceInternetLocationInput,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200 | None:
    """Change a Lusor Phone's Internet exit country

     Moves the phone's Internet exit to `country` (ISO 3166-1 alpha-2,
    one of `GET /internet/locations` `rotating`), and optionally its
    `network` (`home` or `mobile`; omit it to keep the current one),
    `state`, `city` and network operator (`asn`). `country`, `state` and
    `city` are trimmed and lowercased. A change gives a routed phone a
    new IP, and its GPS location follows unless one was set with
    `PUT …/geo`. Not billed.

    `state` and `city` pin the exit to a place, on either network: place
    names in lowercase letters only, for example `washington` and
    `seattle`, or `bavaria` and `munich`. A place the residential route
    doesn't serve is refused with 400 `state_unavailable` or
    `city_unavailable`. Omit both to
    keep the phone's state and city while the country stays the same; a
    new country clears them. Sending either one sets both, and the one
    you omit becomes null: `state` alone clears the city, and
    `city: null` alone clears both. A city name needs a `state`.

    `asn` pins the exit to one network operator by its AS number, any
    integer from 1 to 4294967295, on Home or Mobile: for example `7922`
    (Comcast) on Home or `21928` (T-Mobile) on Mobile. It never changes
    `network`. If that operator has no exit in the chosen place, the
    phone has no internet until you change or clear it. `null` clears it.
    Omit `asn` to keep it while the country and network stay the same; a
    new country or network clears it unless you send it again.

    A change of a phone's active Lusor Internet route that leaves it
    pinned to both a `city` and an `asn` waits up to 60 seconds for the
    phone's new exit before it answers, and answers as soon as the exit
    arrives. If the phone's exit reads succeed and find none in that time,
    the location is still saved and never switched back, and the answer
    carries `warning` with `code` `no_exit`: that operator likely has no
    exit in that city right now. Change the location or clear `asn` to get
    the phone online. A request for the location the phone already has,
    an answer with `applied` `pending`, a phone on your own proxy and a
    phone whose route can't be read answer without a wait or a warning.
    An exit read that fails during the wait ends it there, without a
    warning.

    A phone on its static IP answers 409 `persistent_ip_active`: take it
    off with `DELETE …/static-ip` first. An API key may change phones in
    its own workspace; a signed-in user needs the admin or member role.

    **Retries:** safe: sending the location the phone already has changes nothing (`changed: false`).

    Args:
        workspace_id (UUID):
        device_id (str):
        body (DeviceInternetLocationInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | SetDeviceInternetLocationResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            body=body,
        )
    ).parsed
