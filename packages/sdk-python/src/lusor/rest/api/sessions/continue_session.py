from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.continue_session_input import ContinueSessionInput
from ...models.continue_session_result import ContinueSessionResult
from ...models.error_response import ErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: str,
    *,
    body: ContinueSessionInput,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/sessions/{id}/continue".format(
            id=quote(str(id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Busy | ContinueSessionResult | ErrorResponse | None:
    if response.status_code == 202:
        response_202 = ContinueSessionResult.from_dict(response.json())

        return response_202

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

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
) -> Response[Busy | ContinueSessionResult | ErrorResponse]:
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
    body: ContinueSessionInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[Busy | ContinueSessionResult | ErrorResponse]:
    """Send a follow-up message to a session

     Continues a session started without an agent with a new prompt on
    the same transcript. The follow-up runs on the session's phone. An
    agent turn's session answers `409` (`recording_required`, or
    `agent_needs_device` when the agent has no phone); send the agent a
    new turn with `POST /v1/agents/{id}/turns` instead, which keeps the
    context of its earlier turns. If the session is still running, the
    follow-up is queued behind it (`queued: true`) and runs when the
    current run ends. Continuing a finished session is allowed.

    Send an `Idempotency-Key` header to make retries safe: the same key
    attaches to the original follow-up instead of sending a second one.

    Workspace scope: `workspaceId` in the body, otherwise the workspace
    bound to the API key.

    Args:
        id (str):
        idempotency_key (str | Unset):
        body (ContinueSessionInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ContinueSessionResult | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
        idempotency_key=idempotency_key,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: ContinueSessionInput,
    idempotency_key: str | Unset = UNSET,
) -> Busy | ContinueSessionResult | ErrorResponse | None:
    """Send a follow-up message to a session

     Continues a session started without an agent with a new prompt on
    the same transcript. The follow-up runs on the session's phone. An
    agent turn's session answers `409` (`recording_required`, or
    `agent_needs_device` when the agent has no phone); send the agent a
    new turn with `POST /v1/agents/{id}/turns` instead, which keeps the
    context of its earlier turns. If the session is still running, the
    follow-up is queued behind it (`queued: true`) and runs when the
    current run ends. Continuing a finished session is allowed.

    Send an `Idempotency-Key` header to make retries safe: the same key
    attaches to the original follow-up instead of sending a second one.

    Workspace scope: `workspaceId` in the body, otherwise the workspace
    bound to the API key.

    Args:
        id (str):
        idempotency_key (str | Unset):
        body (ContinueSessionInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ContinueSessionResult | ErrorResponse
    """

    return sync_detailed(
        id=id,
        client=client,
        body=body,
        idempotency_key=idempotency_key,
    ).parsed


async def asyncio_detailed(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: ContinueSessionInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[Busy | ContinueSessionResult | ErrorResponse]:
    """Send a follow-up message to a session

     Continues a session started without an agent with a new prompt on
    the same transcript. The follow-up runs on the session's phone. An
    agent turn's session answers `409` (`recording_required`, or
    `agent_needs_device` when the agent has no phone); send the agent a
    new turn with `POST /v1/agents/{id}/turns` instead, which keeps the
    context of its earlier turns. If the session is still running, the
    follow-up is queued behind it (`queued: true`) and runs when the
    current run ends. Continuing a finished session is allowed.

    Send an `Idempotency-Key` header to make retries safe: the same key
    attaches to the original follow-up instead of sending a second one.

    Workspace scope: `workspaceId` in the body, otherwise the workspace
    bound to the API key.

    Args:
        id (str):
        idempotency_key (str | Unset):
        body (ContinueSessionInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ContinueSessionResult | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
        idempotency_key=idempotency_key,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: ContinueSessionInput,
    idempotency_key: str | Unset = UNSET,
) -> Busy | ContinueSessionResult | ErrorResponse | None:
    """Send a follow-up message to a session

     Continues a session started without an agent with a new prompt on
    the same transcript. The follow-up runs on the session's phone. An
    agent turn's session answers `409` (`recording_required`, or
    `agent_needs_device` when the agent has no phone); send the agent a
    new turn with `POST /v1/agents/{id}/turns` instead, which keeps the
    context of its earlier turns. If the session is still running, the
    follow-up is queued behind it (`queued: true`) and runs when the
    current run ends. Continuing a finished session is allowed.

    Send an `Idempotency-Key` header to make retries safe: the same key
    attaches to the original follow-up instead of sending a second one.

    Workspace scope: `workspaceId` in the body, otherwise the workspace
    bound to the API key.

    Args:
        id (str):
        idempotency_key (str | Unset):
        body (ContinueSessionInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ContinueSessionResult | ErrorResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
            idempotency_key=idempotency_key,
        )
    ).parsed
