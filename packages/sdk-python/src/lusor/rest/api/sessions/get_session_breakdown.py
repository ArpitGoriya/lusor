from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.get_session_breakdown_response_200 import GetSessionBreakdownResponse200
from ...types import Response


def _get_kwargs(
    id: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/sessions/{id}/breakdown".format(
            id=quote(str(id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | GetSessionBreakdownResponse200 | None:
    if response.status_code == 200:
        response_200 = GetSessionBreakdownResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 403:
        response_403 = ErrorResponse.from_dict(response.json())

        return response_403

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | GetSessionBreakdownResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    id: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | GetSessionBreakdownResponse200]:
    """Get the detailed step breakdown (session JSON)

     The replay view's JSON breakdown: the session detail and its full event
    list as one `lusor.session.v1` document. Included only on App tiers with
    the detailed step breakdown (Hobby and above); other tiers get 403
    `detailed_breakdown_not_in_plan` and no session data. The same
    retention window as `GET /v1/sessions/{id}` and `/events` applies.

    Args:
        id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetSessionBreakdownResponse200]
    """

    kwargs = _get_kwargs(
        id=id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: str,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | GetSessionBreakdownResponse200 | None:
    """Get the detailed step breakdown (session JSON)

     The replay view's JSON breakdown: the session detail and its full event
    list as one `lusor.session.v1` document. Included only on App tiers with
    the detailed step breakdown (Hobby and above); other tiers get 403
    `detailed_breakdown_not_in_plan` and no session data. The same
    retention window as `GET /v1/sessions/{id}` and `/events` applies.

    Args:
        id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetSessionBreakdownResponse200
    """

    return sync_detailed(
        id=id,
        client=client,
    ).parsed


async def asyncio_detailed(
    id: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | GetSessionBreakdownResponse200]:
    """Get the detailed step breakdown (session JSON)

     The replay view's JSON breakdown: the session detail and its full event
    list as one `lusor.session.v1` document. Included only on App tiers with
    the detailed step breakdown (Hobby and above); other tiers get 403
    `detailed_breakdown_not_in_plan` and no session data. The same
    retention window as `GET /v1/sessions/{id}` and `/events` applies.

    Args:
        id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | GetSessionBreakdownResponse200]
    """

    kwargs = _get_kwargs(
        id=id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: str,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | GetSessionBreakdownResponse200 | None:
    """Get the detailed step breakdown (session JSON)

     The replay view's JSON breakdown: the session detail and its full event
    list as one `lusor.session.v1` document. Included only on App tiers with
    the detailed step breakdown (Hobby and above); other tiers get 403
    `detailed_breakdown_not_in_plan` and no session data. The same
    retention window as `GET /v1/sessions/{id}` and `/events` applies.

    Args:
        id (str):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | GetSessionBreakdownResponse200
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
        )
    ).parsed
