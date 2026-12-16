from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.check_device_internet_location_response_200 import CheckDeviceInternetLocationResponse200
from ...models.check_device_internet_location_response_202 import CheckDeviceInternetLocationResponse202
from ...models.error_response import ErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/internet-location/check".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = CheckDeviceInternetLocationResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 202:
        response_202 = CheckDeviceInternetLocationResponse202.from_dict(response.json())

        return response_202

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 402:
        response_402 = ErrorResponse.from_dict(response.json())

        return response_402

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
) -> Response[Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse]:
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
) -> Response[Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse]:
    """Check a Lusor Phone's public IP and location

     Checks, on the phone itself, the IP, city, region, country and
    network its traffic exits from, whichever connection it is on.
    Nothing on the phone changes. Answers at once:

    - `200` with the phone's last reading when it settled under 30
      seconds ago; no new check runs.
    - `202` with `state: "pending"` when a check started or one is
      already running. Read `GET …/internet-location/check` until it
      answers a check whose `state` is not `pending` and whose
      `checkedAt` is the same as this one's or later: that is this
      check's result.

    `state` is `connected` when the phone read its IP, `failing` when
    no traffic passed, and `inconclusive` when the reading was
    unusable. On `inconclusive`, `ip`, `country` and `timezone` may be
    Lusor's own view of the phone's current exit instead, with
    `gatewayObservedAt` set.

    **Retries:** safe: a repeat joins the running check or answers the
    recent reading.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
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
) -> Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse | None:
    """Check a Lusor Phone's public IP and location

     Checks, on the phone itself, the IP, city, region, country and
    network its traffic exits from, whichever connection it is on.
    Nothing on the phone changes. Answers at once:

    - `200` with the phone's last reading when it settled under 30
      seconds ago; no new check runs.
    - `202` with `state: "pending"` when a check started or one is
      already running. Read `GET …/internet-location/check` until it
      answers a check whose `state` is not `pending` and whose
      `checkedAt` is the same as this one's or later: that is this
      check's result.

    `state` is `connected` when the phone read its IP, `failing` when
    no traffic passed, and `inconclusive` when the reading was
    unusable. On `inconclusive`, `ip`, `country` and `timezone` may be
    Lusor's own view of the phone's current exit instead, with
    `gatewayObservedAt` set.

    **Retries:** safe: a repeat joins the running check or answers the
    recent reading.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse]:
    """Check a Lusor Phone's public IP and location

     Checks, on the phone itself, the IP, city, region, country and
    network its traffic exits from, whichever connection it is on.
    Nothing on the phone changes. Answers at once:

    - `200` with the phone's last reading when it settled under 30
      seconds ago; no new check runs.
    - `202` with `state: "pending"` when a check started or one is
      already running. Read `GET …/internet-location/check` until it
      answers a check whose `state` is not `pending` and whose
      `checkedAt` is the same as this one's or later: that is this
      check's result.

    `state` is `connected` when the phone read its IP, `failing` when
    no traffic passed, and `inconclusive` when the reading was
    unusable. On `inconclusive`, `ip`, `country` and `timezone` may be
    Lusor's own view of the phone's current exit instead, with
    `gatewayObservedAt` set.

    **Retries:** safe: a repeat joins the running check or answers the
    recent reading.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
) -> Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse | None:
    """Check a Lusor Phone's public IP and location

     Checks, on the phone itself, the IP, city, region, country and
    network its traffic exits from, whichever connection it is on.
    Nothing on the phone changes. Answers at once:

    - `200` with the phone's last reading when it settled under 30
      seconds ago; no new check runs.
    - `202` with `state: "pending"` when a check started or one is
      already running. Read `GET …/internet-location/check` until it
      answers a check whose `state` is not `pending` and whose
      `checkedAt` is the same as this one's or later: that is this
      check's result.

    `state` is `connected` when the phone read its IP, `failing` when
    no traffic passed, and `inconclusive` when the reading was
    unusable. On `inconclusive`, `ip`, `country` and `timezone` may be
    Lusor's own view of the phone's current exit instead, with
    `gatewayObservedAt` set.

    **Retries:** safe: a repeat joins the running check or answers the
    recent reading.

    Args:
        workspace_id (UUID):
        device_id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | CheckDeviceInternetLocationResponse200 | CheckDeviceInternetLocationResponse202 | ErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
        )
    ).parsed
