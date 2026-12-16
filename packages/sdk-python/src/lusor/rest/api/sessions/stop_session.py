from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.stop_session_result import StopSessionResult
from ...models.workspace_scope_input import WorkspaceScopeInput
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: str,
    *,
    body: WorkspaceScopeInput | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/sessions/{id}/stop".format(
            id=quote(str(id), safe=""),
        ),
        "params": params,
    }

    if not isinstance(body, Unset):
        _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | StopSessionResult | None:
    if response.status_code == 200:
        response_200 = StopSessionResult.from_dict(response.json())

        return response_200

    if response.status_code == 202:
        response_202 = StopSessionResult.from_dict(response.json())

        return response_202

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | StopSessionResult]:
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
    body: WorkspaceScopeInput | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | StopSessionResult]:
    """Cancel a running session

     Idempotent cancel. Repeated calls after a successful cancel return
    `status: "noop"`.

    While the session's run is still starting on its phone, the answer is
    `202` with `status: "stopping"` and `reason: "stop_queued"`: the stop
    is accepted and applied as soon as the run can take it. A run that has
    already ended is left as it is. Read the session for its final status.

    Workspace scope is resolved in this order (first non-empty wins):
    `workspaceId` in the JSON body, then `?workspaceId=`, then the
    workspace bound to the API key, so API-key callers may omit it.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same stopped state.

    Args:
        id (str):
        workspace_id (UUID | Unset):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | StopSessionResult]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
        workspace_id=workspace_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | StopSessionResult | None:
    """Cancel a running session

     Idempotent cancel. Repeated calls after a successful cancel return
    `status: "noop"`.

    While the session's run is still starting on its phone, the answer is
    `202` with `status: "stopping"` and `reason: "stop_queued"`: the stop
    is accepted and applied as soon as the run can take it. A run that has
    already ended is left as it is. Read the session for its final status.

    Workspace scope is resolved in this order (first non-empty wins):
    `workspaceId` in the JSON body, then `?workspaceId=`, then the
    workspace bound to the API key, so API-key callers may omit it.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same stopped state.

    Args:
        id (str):
        workspace_id (UUID | Unset):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | StopSessionResult
    """

    return sync_detailed(
        id=id,
        client=client,
        body=body,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | StopSessionResult]:
    """Cancel a running session

     Idempotent cancel. Repeated calls after a successful cancel return
    `status: "noop"`.

    While the session's run is still starting on its phone, the answer is
    `202` with `status: "stopping"` and `reason: "stop_queued"`: the stop
    is accepted and applied as soon as the run can take it. A run that has
    already ended is left as it is. Read the session for its final status.

    Workspace scope is resolved in this order (first non-empty wins):
    `workspaceId` in the JSON body, then `?workspaceId=`, then the
    workspace bound to the API key, so API-key callers may omit it.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same stopped state.

    Args:
        id (str):
        workspace_id (UUID | Unset):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | StopSessionResult]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | StopSessionResult | None:
    """Cancel a running session

     Idempotent cancel. Repeated calls after a successful cancel return
    `status: "noop"`.

    While the session's run is still starting on its phone, the answer is
    `202` with `status: "stopping"` and `reason: "stop_queued"`: the stop
    is accepted and applied as soon as the run can take it. A run that has
    already ended is left as it is. Read the session for its final status.

    Workspace scope is resolved in this order (first non-empty wins):
    `workspaceId` in the JSON body, then `?workspaceId=`, then the
    workspace bound to the API key, so API-key callers may omit it.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same stopped state.

    Args:
        id (str):
        workspace_id (UUID | Unset):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | StopSessionResult
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
            workspace_id=workspace_id,
        )
    ).parsed
