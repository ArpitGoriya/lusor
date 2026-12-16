from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...models.list_internet_cities_response_200 import ListInternetCitiesResponse200
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    country: str,
    state: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/internet/locations/{country}/states/{state}/cities".format(
            workspace_id=quote(str(workspace_id), safe=""),
            country=quote(str(country), safe=""),
            state=quote(str(state), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Busy | ErrorResponse | ListInternetCitiesResponse200 | None:
    if response.status_code == 200:
        response_200 = ListInternetCitiesResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 429:
        response_429 = Busy.from_dict(response.json())

        return response_429

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[Busy | ErrorResponse | ListInternetCitiesResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    country: str,
    state: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[Busy | ErrorResponse | ListInternetCitiesResponse200]:
    """List the cities of one state a Lusor Phone's Internet can exit from

     The cities in `state` that a phone's rotating Home IP can be pinned
    to with `PUT …/internet-location`, sorted by name. `code` is the
    value to send as `city`.

    Args:
        workspace_id (UUID):
        country (str):
        state (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | ListInternetCitiesResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        country=country,
        state=state,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    country: str,
    state: str,
    *,
    client: AuthenticatedClient | Client,
) -> Busy | ErrorResponse | ListInternetCitiesResponse200 | None:
    """List the cities of one state a Lusor Phone's Internet can exit from

     The cities in `state` that a phone's rotating Home IP can be pinned
    to with `PUT …/internet-location`, sorted by name. `code` is the
    value to send as `city`.

    Args:
        workspace_id (UUID):
        country (str):
        state (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | ListInternetCitiesResponse200
    """

    return sync_detailed(
        workspace_id=workspace_id,
        country=country,
        state=state,
        client=client,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    country: str,
    state: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[Busy | ErrorResponse | ListInternetCitiesResponse200]:
    """List the cities of one state a Lusor Phone's Internet can exit from

     The cities in `state` that a phone's rotating Home IP can be pinned
    to with `PUT …/internet-location`, sorted by name. `code` is the
    value to send as `city`.

    Args:
        workspace_id (UUID):
        country (str):
        state (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | ListInternetCitiesResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        country=country,
        state=state,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    country: str,
    state: str,
    *,
    client: AuthenticatedClient | Client,
) -> Busy | ErrorResponse | ListInternetCitiesResponse200 | None:
    """List the cities of one state a Lusor Phone's Internet can exit from

     The cities in `state` that a phone's rotating Home IP can be pinned
    to with `PUT …/internet-location`, sorted by name. `code` is the
    value to send as `city`.

    Args:
        workspace_id (UUID):
        country (str):
        state (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | ListInternetCitiesResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            country=country,
            state=state,
            client=client,
        )
    ).parsed
