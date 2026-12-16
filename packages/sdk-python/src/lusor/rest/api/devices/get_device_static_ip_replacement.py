from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...models.get_device_static_ip_replacement_response_200 import GetDeviceStaticIpReplacementResponse200
from ...models.get_device_static_ip_replacement_response_202 import GetDeviceStaticIpReplacementResponse202
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    operation: str | Unset = UNSET,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    params["operation"] = operation

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/static-ip/replace".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> (
    Busy
    | ErrorResponse
    | ErrorResponse
    | ValidationErrorResponse
    | GetDeviceStaticIpReplacementResponse200
    | GetDeviceStaticIpReplacementResponse202
    | None
):
    if response.status_code == 200:
        response_200 = GetDeviceStaticIpReplacementResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 202:
        response_202 = GetDeviceStaticIpReplacementResponse202.from_dict(response.json())

        return response_202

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
) -> Response[
    Busy
    | ErrorResponse
    | ErrorResponse
    | ValidationErrorResponse
    | GetDeviceStaticIpReplacementResponse200
    | GetDeviceStaticIpReplacementResponse202
]:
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
    operation: str | Unset = UNSET,
) -> Response[
    Busy
    | ErrorResponse
    | ErrorResponse
    | ValidationErrorResponse
    | GetDeviceStaticIpReplacementResponse200
    | GetDeviceStaticIpReplacementResponse202
]:
    """Get a phone's Persistent IP replacement price

     Without `operation`: the price of a replacement (`price.usd`,
    charged to the card on file), how many of the 3 replacements per 24
    hours are left, the last 24 hours' replacements, and the other phones
    on the same IP (`sharedWith`; a replacement moves them all). Nothing
    is charged. The replacement itself is made in the Lusor dashboard by a
    workspace admin; an API key cannot replace an IP.

    With the `operation` id of a replacement started in the dashboard:
    `200` once it settled, `202` while in progress (poll again).

    An API key may use phones in its own workspace; a signed-in user
    needs the admin role.

    Args:
        workspace_id (UUID):
        device_id (str):
        operation (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | ErrorResponse | ValidationErrorResponse | GetDeviceStaticIpReplacementResponse200 | GetDeviceStaticIpReplacementResponse202]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        operation=operation,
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
    operation: str | Unset = UNSET,
) -> (
    Busy
    | ErrorResponse
    | ErrorResponse
    | ValidationErrorResponse
    | GetDeviceStaticIpReplacementResponse200
    | GetDeviceStaticIpReplacementResponse202
    | None
):
    """Get a phone's Persistent IP replacement price

     Without `operation`: the price of a replacement (`price.usd`,
    charged to the card on file), how many of the 3 replacements per 24
    hours are left, the last 24 hours' replacements, and the other phones
    on the same IP (`sharedWith`; a replacement moves them all). Nothing
    is charged. The replacement itself is made in the Lusor dashboard by a
    workspace admin; an API key cannot replace an IP.

    With the `operation` id of a replacement started in the dashboard:
    `200` once it settled, `202` while in progress (poll again).

    An API key may use phones in its own workspace; a signed-in user
    needs the admin role.

    Args:
        workspace_id (UUID):
        device_id (str):
        operation (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | ErrorResponse | ValidationErrorResponse | GetDeviceStaticIpReplacementResponse200 | GetDeviceStaticIpReplacementResponse202
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        operation=operation,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    operation: str | Unset = UNSET,
) -> Response[
    Busy
    | ErrorResponse
    | ErrorResponse
    | ValidationErrorResponse
    | GetDeviceStaticIpReplacementResponse200
    | GetDeviceStaticIpReplacementResponse202
]:
    """Get a phone's Persistent IP replacement price

     Without `operation`: the price of a replacement (`price.usd`,
    charged to the card on file), how many of the 3 replacements per 24
    hours are left, the last 24 hours' replacements, and the other phones
    on the same IP (`sharedWith`; a replacement moves them all). Nothing
    is charged. The replacement itself is made in the Lusor dashboard by a
    workspace admin; an API key cannot replace an IP.

    With the `operation` id of a replacement started in the dashboard:
    `200` once it settled, `202` while in progress (poll again).

    An API key may use phones in its own workspace; a signed-in user
    needs the admin role.

    Args:
        workspace_id (UUID):
        device_id (str):
        operation (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | ErrorResponse | ValidationErrorResponse | GetDeviceStaticIpReplacementResponse200 | GetDeviceStaticIpReplacementResponse202]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        operation=operation,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    operation: str | Unset = UNSET,
) -> (
    Busy
    | ErrorResponse
    | ErrorResponse
    | ValidationErrorResponse
    | GetDeviceStaticIpReplacementResponse200
    | GetDeviceStaticIpReplacementResponse202
    | None
):
    """Get a phone's Persistent IP replacement price

     Without `operation`: the price of a replacement (`price.usd`,
    charged to the card on file), how many of the 3 replacements per 24
    hours are left, the last 24 hours' replacements, and the other phones
    on the same IP (`sharedWith`; a replacement moves them all). Nothing
    is charged. The replacement itself is made in the Lusor dashboard by a
    workspace admin; an API key cannot replace an IP.

    With the `operation` id of a replacement started in the dashboard:
    `200` once it settled, `202` while in progress (poll again).

    An API key may use phones in its own workspace; a signed-in user
    needs the admin role.

    Args:
        workspace_id (UUID):
        device_id (str):
        operation (str | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | ErrorResponse | ValidationErrorResponse | GetDeviceStaticIpReplacementResponse200 | GetDeviceStaticIpReplacementResponse202
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            operation=operation,
        )
    ).parsed
