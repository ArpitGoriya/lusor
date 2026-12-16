from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.cancel_queued_followup_result import CancelQueuedFollowupResult
from ...models.error_response import ErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: str,
    invocation_id: str,
    *,
    workspace_id: UUID | Unset = UNSET,
) -> dict[str, Any]:

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "delete",
        "url": "/v1/sessions/{id}/queue/{invocation_id}".format(
            id=quote(str(id), safe=""),
            invocation_id=quote(str(invocation_id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> CancelQueuedFollowupResult | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = CancelQueuedFollowupResult.from_dict(response.json())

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
) -> Response[CancelQueuedFollowupResult | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    id: str,
    invocation_id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[CancelQueuedFollowupResult | ErrorResponse]:
    """Cancel a queued follow-up or queued agent turn

     Removes a turn that is waiting behind a running one, before it
    starts. `invocationId` is the `invocationId` of the `202`
    `{ queued: true }` response of `POST /v1/sessions/{id}/continue` or
    `POST /v1/agents/{id}/turns`. Idempotent: cancelling an
    already-cancelled entry returns `alreadyCancelled: true`. An unknown
    `invocationId` returns `404`.

    Workspace scope is resolved from `?workspaceId=` or the workspace
    bound to the API key.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same cancelled state.

    Args:
        id (str):
        invocation_id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CancelQueuedFollowupResult | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        invocation_id=invocation_id,
        workspace_id=workspace_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: str,
    invocation_id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> CancelQueuedFollowupResult | ErrorResponse | None:
    """Cancel a queued follow-up or queued agent turn

     Removes a turn that is waiting behind a running one, before it
    starts. `invocationId` is the `invocationId` of the `202`
    `{ queued: true }` response of `POST /v1/sessions/{id}/continue` or
    `POST /v1/agents/{id}/turns`. Idempotent: cancelling an
    already-cancelled entry returns `alreadyCancelled: true`. An unknown
    `invocationId` returns `404`.

    Workspace scope is resolved from `?workspaceId=` or the workspace
    bound to the API key.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same cancelled state.

    Args:
        id (str):
        invocation_id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CancelQueuedFollowupResult | ErrorResponse
    """

    return sync_detailed(
        id=id,
        invocation_id=invocation_id,
        client=client,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    id: str,
    invocation_id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[CancelQueuedFollowupResult | ErrorResponse]:
    """Cancel a queued follow-up or queued agent turn

     Removes a turn that is waiting behind a running one, before it
    starts. `invocationId` is the `invocationId` of the `202`
    `{ queued: true }` response of `POST /v1/sessions/{id}/continue` or
    `POST /v1/agents/{id}/turns`. Idempotent: cancelling an
    already-cancelled entry returns `alreadyCancelled: true`. An unknown
    `invocationId` returns `404`.

    Workspace scope is resolved from `?workspaceId=` or the workspace
    bound to the API key.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same cancelled state.

    Args:
        id (str):
        invocation_id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CancelQueuedFollowupResult | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        invocation_id=invocation_id,
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: str,
    invocation_id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> CancelQueuedFollowupResult | ErrorResponse | None:
    """Cancel a queued follow-up or queued agent turn

     Removes a turn that is waiting behind a running one, before it
    starts. `invocationId` is the `invocationId` of the `202`
    `{ queued: true }` response of `POST /v1/sessions/{id}/continue` or
    `POST /v1/agents/{id}/turns`. Idempotent: cancelling an
    already-cancelled entry returns `alreadyCancelled: true`. An unknown
    `invocationId` returns `404`.

    Workspace scope is resolved from `?workspaceId=` or the workspace
    bound to the API key.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same cancelled state.

    Args:
        id (str):
        invocation_id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CancelQueuedFollowupResult | ErrorResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            invocation_id=invocation_id,
            client=client,
            workspace_id=workspace_id,
        )
    ).parsed
