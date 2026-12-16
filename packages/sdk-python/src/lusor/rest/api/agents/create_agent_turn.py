from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_turn_dispatch_response import AgentTurnDispatchResponse
from ...models.create_agent_turn_input import CreateAgentTurnInput
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: UUID,
    *,
    body: CreateAgentTurnInput,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/agents/{id}/turns".format(
            id=quote(str(id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 202:
        response_202 = AgentTurnDispatchResponse.from_dict(response.json())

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

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: CreateAgentTurnInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Submit a turn to an agent

     Queues a run for the agent. A queued turn returns `queued: true`,
    `needsDevice: false`, `deviceId: null`, `recording: false` and an
    `invocationId`. The agent does its phone work in separate sessions
    on the phone. Track the turn with the returned `sessionId` under
    `/v1/sessions/{id}`.

    A prompt that only asks to stop, such as `Stop!`, cancels the agent's
    live turns and their phone tasks. The reply is `Stopped.`. The POST
    returns `status: completed`, `queued: false` and no `invocationId`.
    The acknowledgment uses no credits.

    A prompt that starts with a stop command and asks for more work,
    such as `Stop and open Settings`, cancels live turns and their phone
    tasks before queuing the whole prompt. The new turn uses the normal
    credit check. If cancellation cannot be confirmed, the request
    returns an error without queuing a new turn.

    A prompt sent while a phone task waits for a password or code first
    tries to cancel the turn that started that task, so the prompt does
    not wait behind it. This cancel is best-effort: if it fails or times
    out, the prompt is still accepted and queued (202). A stop command
    instead returns an error when cancellation cannot be confirmed.

    Send an `Idempotency-Key` header to make retries safe. A request that
    repeats a key starts no new run. It answers the original turn with
    its current `status` and no `invocationId`.

    Args:
        id (UUID):
        idempotency_key (str | Unset):
        body (CreateAgentTurnInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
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
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: CreateAgentTurnInput,
    idempotency_key: str | Unset = UNSET,
) -> AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Submit a turn to an agent

     Queues a run for the agent. A queued turn returns `queued: true`,
    `needsDevice: false`, `deviceId: null`, `recording: false` and an
    `invocationId`. The agent does its phone work in separate sessions
    on the phone. Track the turn with the returned `sessionId` under
    `/v1/sessions/{id}`.

    A prompt that only asks to stop, such as `Stop!`, cancels the agent's
    live turns and their phone tasks. The reply is `Stopped.`. The POST
    returns `status: completed`, `queued: false` and no `invocationId`.
    The acknowledgment uses no credits.

    A prompt that starts with a stop command and asks for more work,
    such as `Stop and open Settings`, cancels live turns and their phone
    tasks before queuing the whole prompt. The new turn uses the normal
    credit check. If cancellation cannot be confirmed, the request
    returns an error without queuing a new turn.

    A prompt sent while a phone task waits for a password or code first
    tries to cancel the turn that started that task, so the prompt does
    not wait behind it. This cancel is best-effort: if it fails or times
    out, the prompt is still accepted and queued (202). A stop command
    instead returns an error when cancellation cannot be confirmed.

    Send an `Idempotency-Key` header to make retries safe. A request that
    repeats a key starts no new run. It answers the original turn with
    its current `status` and no `invocationId`.

    Args:
        id (UUID):
        idempotency_key (str | Unset):
        body (CreateAgentTurnInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        id=id,
        client=client,
        body=body,
        idempotency_key=idempotency_key,
    ).parsed


async def asyncio_detailed(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: CreateAgentTurnInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Submit a turn to an agent

     Queues a run for the agent. A queued turn returns `queued: true`,
    `needsDevice: false`, `deviceId: null`, `recording: false` and an
    `invocationId`. The agent does its phone work in separate sessions
    on the phone. Track the turn with the returned `sessionId` under
    `/v1/sessions/{id}`.

    A prompt that only asks to stop, such as `Stop!`, cancels the agent's
    live turns and their phone tasks. The reply is `Stopped.`. The POST
    returns `status: completed`, `queued: false` and no `invocationId`.
    The acknowledgment uses no credits.

    A prompt that starts with a stop command and asks for more work,
    such as `Stop and open Settings`, cancels live turns and their phone
    tasks before queuing the whole prompt. The new turn uses the normal
    credit check. If cancellation cannot be confirmed, the request
    returns an error without queuing a new turn.

    A prompt sent while a phone task waits for a password or code first
    tries to cancel the turn that started that task, so the prompt does
    not wait behind it. This cancel is best-effort: if it fails or times
    out, the prompt is still accepted and queued (202). A stop command
    instead returns an error when cancellation cannot be confirmed.

    Send an `Idempotency-Key` header to make retries safe. A request that
    repeats a key starts no new run. It answers the original turn with
    its current `status` and no `invocationId`.

    Args:
        id (UUID):
        idempotency_key (str | Unset):
        body (CreateAgentTurnInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
        idempotency_key=idempotency_key,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: CreateAgentTurnInput,
    idempotency_key: str | Unset = UNSET,
) -> AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Submit a turn to an agent

     Queues a run for the agent. A queued turn returns `queued: true`,
    `needsDevice: false`, `deviceId: null`, `recording: false` and an
    `invocationId`. The agent does its phone work in separate sessions
    on the phone. Track the turn with the returned `sessionId` under
    `/v1/sessions/{id}`.

    A prompt that only asks to stop, such as `Stop!`, cancels the agent's
    live turns and their phone tasks. The reply is `Stopped.`. The POST
    returns `status: completed`, `queued: false` and no `invocationId`.
    The acknowledgment uses no credits.

    A prompt that starts with a stop command and asks for more work,
    such as `Stop and open Settings`, cancels live turns and their phone
    tasks before queuing the whole prompt. The new turn uses the normal
    credit check. If cancellation cannot be confirmed, the request
    returns an error without queuing a new turn.

    A prompt sent while a phone task waits for a password or code first
    tries to cancel the turn that started that task, so the prompt does
    not wait behind it. This cancel is best-effort: if it fails or times
    out, the prompt is still accepted and queued (202). A stop command
    instead returns an error when cancellation cannot be confirmed.

    Send an `Idempotency-Key` header to make retries safe. A request that
    repeats a key starts no new run. It answers the original turn with
    its current `status` and no `invocationId`.

    Args:
        id (UUID):
        idempotency_key (str | Unset):
        body (CreateAgentTurnInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentTurnDispatchResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
            idempotency_key=idempotency_key,
        )
    ).parsed
