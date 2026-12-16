from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.search_ios_catalog_response_200 import SearchIosCatalogResponse200
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    workspace_id: UUID | Unset = UNSET,
    q: str | Unset = UNSET,
    limit: int | Unset = 25,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params["q"] = q

    params["limit"] = limit

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/catalog/ios",
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | SearchIosCatalogResponse200 | None:
    if response.status_code == 200:
        response_200 = SearchIosCatalogResponse200.from_dict(response.json())

        return response_200

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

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
) -> Response[ErrorResponse | SearchIosCatalogResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    q: str | Unset = UNSET,
    limit: int | Unset = 25,
) -> Response[ErrorResponse | SearchIosCatalogResponse200]:
    """Search iOS apps for a Cloud iPhone

     Searches the US App Store for apps to install on a Cloud iPhone
    (`installMode: vphone_catalog`). Without `q`, returns a short list of
    popular apps. `supported: false` apps can't be installed on a Cloud
    iPhone (paid apps, for example); `notes` says why, or what doesn't
    work in the app. Results are cached for up to 10 minutes.

    Args:
        workspace_id (UUID | Unset):
        q (str | Unset):
        limit (int | Unset):  Default: 25.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SearchIosCatalogResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        q=q,
        limit=limit,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    q: str | Unset = UNSET,
    limit: int | Unset = 25,
) -> ErrorResponse | SearchIosCatalogResponse200 | None:
    """Search iOS apps for a Cloud iPhone

     Searches the US App Store for apps to install on a Cloud iPhone
    (`installMode: vphone_catalog`). Without `q`, returns a short list of
    popular apps. `supported: false` apps can't be installed on a Cloud
    iPhone (paid apps, for example); `notes` says why, or what doesn't
    work in the app. Results are cached for up to 10 minutes.

    Args:
        workspace_id (UUID | Unset):
        q (str | Unset):
        limit (int | Unset):  Default: 25.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SearchIosCatalogResponse200
    """

    return sync_detailed(
        client=client,
        workspace_id=workspace_id,
        q=q,
        limit=limit,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    q: str | Unset = UNSET,
    limit: int | Unset = 25,
) -> Response[ErrorResponse | SearchIosCatalogResponse200]:
    """Search iOS apps for a Cloud iPhone

     Searches the US App Store for apps to install on a Cloud iPhone
    (`installMode: vphone_catalog`). Without `q`, returns a short list of
    popular apps. `supported: false` apps can't be installed on a Cloud
    iPhone (paid apps, for example); `notes` says why, or what doesn't
    work in the app. Results are cached for up to 10 minutes.

    Args:
        workspace_id (UUID | Unset):
        q (str | Unset):
        limit (int | Unset):  Default: 25.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | SearchIosCatalogResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        q=q,
        limit=limit,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
    q: str | Unset = UNSET,
    limit: int | Unset = 25,
) -> ErrorResponse | SearchIosCatalogResponse200 | None:
    """Search iOS apps for a Cloud iPhone

     Searches the US App Store for apps to install on a Cloud iPhone
    (`installMode: vphone_catalog`). Without `q`, returns a short list of
    popular apps. `supported: false` apps can't be installed on a Cloud
    iPhone (paid apps, for example); `notes` says why, or what doesn't
    work in the app. Results are cached for up to 10 minutes.

    Args:
        workspace_id (UUID | Unset):
        q (str | Unset):
        limit (int | Unset):  Default: 25.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | SearchIosCatalogResponse200
    """

    return (
        await asyncio_detailed(
            client=client,
            workspace_id=workspace_id,
            q=q,
            limit=limit,
        )
    ).parsed
