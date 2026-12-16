from http import HTTPStatus
from typing import Any

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.list_skills_response_200 import ListSkillsResponse200
from ...models.list_skills_scope import ListSkillsScope
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    scope: ListSkillsScope | Unset = ListSkillsScope.OWN,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    json_scope: str | Unset = UNSET
    if not isinstance(scope, Unset):
        json_scope = scope.value

    params["scope"] = json_scope

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/skills",
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ListSkillsResponse200 | None:
    if response.status_code == 200:
        response_200 = ListSkillsResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ListSkillsResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    scope: ListSkillsScope | Unset = ListSkillsScope.OWN,
) -> Response[ErrorResponse | ListSkillsResponse200]:
    """List skills

    Args:
        scope (ListSkillsScope | Unset):  Default: ListSkillsScope.OWN.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ListSkillsResponse200]
    """

    kwargs = _get_kwargs(
        scope=scope,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    scope: ListSkillsScope | Unset = ListSkillsScope.OWN,
) -> ErrorResponse | ListSkillsResponse200 | None:
    """List skills

    Args:
        scope (ListSkillsScope | Unset):  Default: ListSkillsScope.OWN.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ListSkillsResponse200
    """

    return sync_detailed(
        client=client,
        scope=scope,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    scope: ListSkillsScope | Unset = ListSkillsScope.OWN,
) -> Response[ErrorResponse | ListSkillsResponse200]:
    """List skills

    Args:
        scope (ListSkillsScope | Unset):  Default: ListSkillsScope.OWN.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ListSkillsResponse200]
    """

    kwargs = _get_kwargs(
        scope=scope,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    scope: ListSkillsScope | Unset = ListSkillsScope.OWN,
) -> ErrorResponse | ListSkillsResponse200 | None:
    """List skills

    Args:
        scope (ListSkillsScope | Unset):  Default: ListSkillsScope.OWN.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ListSkillsResponse200
    """

    return (
        await asyncio_detailed(
            client=client,
            scope=scope,
        )
    ).parsed
