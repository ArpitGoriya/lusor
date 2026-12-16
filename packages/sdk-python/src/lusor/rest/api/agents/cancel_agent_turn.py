from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.cancel_agent_turn_response_200 import CancelAgentTurnResponse200
from ...models.error_response import ErrorResponse
from ...models.workspace_scope_input import WorkspaceScopeInput
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: UUID,
    session_id: str,
    *,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/agents/{id}/turns/{session_id}/cancel".format(
            id=quote(str(id), safe=""),
            session_id=quote(str(session_id), safe=""),
        ),
    }

    if not isinstance(body, Unset):
        _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> CancelAgentTurnResponse200 | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = CancelAgentTurnResponse200.from_dict(response.json())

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

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[CancelAgentTurnResponse200 | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    id: UUID,
    session_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> Response[CancelAgentTurnResponse200 | ErrorResponse]:
    """Cancel a turn that has not started

     Retracts a queued turn before it starts. A turn stays queued while
    the agent works on its earlier turns. Idempotent: a turn that has
    already finished answers `200` with `cancelled: false`. A turn that
    has started returns `400`; stop it with
    `POST /v1/sessions/{id}/stop` instead. `409` means the cancel's
    outcome is not known yet; retry it.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same cancelled state.

    Args:
        id (UUID):
        session_id (str):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CancelAgentTurnResponse200 | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        session_id=session_id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: UUID,
    session_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> CancelAgentTurnResponse200 | ErrorResponse | None:
    """Cancel a turn that has not started

     Retracts a queued turn before it starts. A turn stays queued while
    the agent works on its earlier turns. Idempotent: a turn that has
    already finished answers `200` with `cancelled: false`. A turn that
    has started returns `400`; stop it with
    `POST /v1/sessions/{id}/stop` instead. `409` means the cancel's
    outcome is not known yet; retry it.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same cancelled state.

    Args:
        id (UUID):
        session_id (str):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CancelAgentTurnResponse200 | ErrorResponse
    """

    return sync_detailed(
        id=id,
        session_id=session_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    id: UUID,
    session_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> Response[CancelAgentTurnResponse200 | ErrorResponse]:
    """Cancel a turn that has not started

     Retracts a queued turn before it starts. A turn stays queued while
    the agent works on its earlier turns. Idempotent: a turn that has
    already finished answers `200` with `cancelled: false`. A turn that
    has started returns `400`; stop it with
    `POST /v1/sessions/{id}/stop` instead. `409` means the cancel's
    outcome is not known yet; retry it.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same cancelled state.

    Args:
        id (UUID):
        session_id (str):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CancelAgentTurnResponse200 | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        session_id=session_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: UUID,
    session_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> CancelAgentTurnResponse200 | ErrorResponse | None:
    """Cancel a turn that has not started

     Retracts a queued turn before it starts. A turn stays queued while
    the agent works on its earlier turns. Idempotent: a turn that has
    already finished answers `200` with `cancelled: false`. A turn that
    has started returns `400`; stop it with
    `POST /v1/sessions/{id}/stop` instead. `409` means the cancel's
    outcome is not known yet; retry it.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same cancelled state.

    Args:
        id (UUID):
        session_id (str):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CancelAgentTurnResponse200 | ErrorResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            session_id=session_id,
            client=client,
            body=body,
        )
    ).parsed
