from http import HTTPStatus
from typing import Any, cast
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.delete_model_key_provider import DeleteModelKeyProvider
from ...models.error_response import ErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    provider: DeleteModelKeyProvider,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "delete",
        "url": "/v1/workspaces/{workspace_id}/model-keys/{provider}".format(
            workspace_id=quote(str(workspace_id), safe=""),
            provider=quote(str(provider), safe=""),
        ),
    }

    return _kwargs


def _parse_response(*, client: AuthenticatedClient | Client, response: httpx2.Response) -> Any | ErrorResponse | None:
    if response.status_code == 204:
        response_204 = cast(Any, None)
        return response_204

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

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[Any | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    provider: DeleteModelKeyProvider,
    *,
    client: AuthenticatedClient | Client,
) -> Response[Any | ErrorResponse]:
    """Delete the workspace's own model key for a provider

     Removes the key; runs go back to Lusor's model key. `404` when the
    workspace has no key for `provider`.

    **Retries:** a repeat after success answers `404`; the key is gone either way.

    Args:
        workspace_id (UUID):
        provider (DeleteModelKeyProvider):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Any | ErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        provider=provider,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    provider: DeleteModelKeyProvider,
    *,
    client: AuthenticatedClient | Client,
) -> Any | ErrorResponse | None:
    """Delete the workspace's own model key for a provider

     Removes the key; runs go back to Lusor's model key. `404` when the
    workspace has no key for `provider`.

    **Retries:** a repeat after success answers `404`; the key is gone either way.

    Args:
        workspace_id (UUID):
        provider (DeleteModelKeyProvider):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Any | ErrorResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        provider=provider,
        client=client,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    provider: DeleteModelKeyProvider,
    *,
    client: AuthenticatedClient | Client,
) -> Response[Any | ErrorResponse]:
    """Delete the workspace's own model key for a provider

     Removes the key; runs go back to Lusor's model key. `404` when the
    workspace has no key for `provider`.

    **Retries:** a repeat after success answers `404`; the key is gone either way.

    Args:
        workspace_id (UUID):
        provider (DeleteModelKeyProvider):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Any | ErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        provider=provider,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    provider: DeleteModelKeyProvider,
    *,
    client: AuthenticatedClient | Client,
) -> Any | ErrorResponse | None:
    """Delete the workspace's own model key for a provider

     Removes the key; runs go back to Lusor's model key. `404` when the
    workspace has no key for `provider`.

    **Retries:** a repeat after success answers `404`; the key is gone either way.

    Args:
        workspace_id (UUID):
        provider (DeleteModelKeyProvider):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Any | ErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            provider=provider,
            client=client,
        )
    ).parsed
