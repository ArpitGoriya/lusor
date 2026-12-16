from http import HTTPStatus
from typing import Any

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_device_error import AgentDeviceError
from ...models.agent_task_input import AgentTaskInput
from ...models.agent_task_started import AgentTaskStarted
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    body: AgentTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/agent",
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse | None:
    if response.status_code == 202:
        response_202 = AgentTaskStarted.from_dict(response.json())

        return response_202

    if response.status_code == 400:

        def _parse_response_400(data: object) -> AgentDeviceError | ErrorResponse:
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                response_400_type_0 = AgentDeviceError.from_dict(data)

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

    if response.status_code == 429:
        response_429 = Busy.from_dict(response.json())

        return response_429

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: AgentTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse]:
    """Run a task on a phone

     Starts one run on a phone and returns its id. The task is a session:
    the id is the session id, so `GET /v1/agent/{id}` answers its status
    and result, and `/v1/sessions/{id}` describes the same run.

    The phone is the workspace's only phone when it has one. A workspace
    with several phones passes `device`; without it the request is a
    `400` that lists the ids to choose from. A task holds its phone for
    its duration. A phone already running another task queues this one:
    it reads `processing` and starts when the phone frees, and its result's
    `metadata` then reports `concurrencyLimited` and
    `concurrencyQueueDurationMs`. A task still waiting after 15 minutes
    fails with `queue_expired` without starting, and nothing is charged.

    `schema` asks for the final answer as the object that JSON Schema
    describes.

    Args:
        idempotency_key (str | Unset):
        body (AgentTaskInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse]
    """

    kwargs = _get_kwargs(
        body=body,
        idempotency_key=idempotency_key,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    body: AgentTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse | None:
    """Run a task on a phone

     Starts one run on a phone and returns its id. The task is a session:
    the id is the session id, so `GET /v1/agent/{id}` answers its status
    and result, and `/v1/sessions/{id}` describes the same run.

    The phone is the workspace's only phone when it has one. A workspace
    with several phones passes `device`; without it the request is a
    `400` that lists the ids to choose from. A task holds its phone for
    its duration. A phone already running another task queues this one:
    it reads `processing` and starts when the phone frees, and its result's
    `metadata` then reports `concurrencyLimited` and
    `concurrencyQueueDurationMs`. A task still waiting after 15 minutes
    fails with `queue_expired` without starting, and nothing is charged.

    `schema` asks for the final answer as the object that JSON Schema
    describes.

    Args:
        idempotency_key (str | Unset):
        body (AgentTaskInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse
    """

    return sync_detailed(
        client=client,
        body=body,
        idempotency_key=idempotency_key,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: AgentTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse]:
    """Run a task on a phone

     Starts one run on a phone and returns its id. The task is a session:
    the id is the session id, so `GET /v1/agent/{id}` answers its status
    and result, and `/v1/sessions/{id}` describes the same run.

    The phone is the workspace's only phone when it has one. A workspace
    with several phones passes `device`; without it the request is a
    `400` that lists the ids to choose from. A task holds its phone for
    its duration. A phone already running another task queues this one:
    it reads `processing` and starts when the phone frees, and its result's
    `metadata` then reports `concurrencyLimited` and
    `concurrencyQueueDurationMs`. A task still waiting after 15 minutes
    fails with `queue_expired` without starting, and nothing is charged.

    `schema` asks for the final answer as the object that JSON Schema
    describes.

    Args:
        idempotency_key (str | Unset):
        body (AgentTaskInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse]
    """

    kwargs = _get_kwargs(
        body=body,
        idempotency_key=idempotency_key,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    body: AgentTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse | None:
    """Run a task on a phone

     Starts one run on a phone and returns its id. The task is a session:
    the id is the session id, so `GET /v1/agent/{id}` answers its status
    and result, and `/v1/sessions/{id}` describes the same run.

    The phone is the workspace's only phone when it has one. A workspace
    with several phones passes `device`; without it the request is a
    `400` that lists the ids to choose from. A task holds its phone for
    its duration. A phone already running another task queues this one:
    it reads `processing` and starts when the phone frees, and its result's
    `metadata` then reports `concurrencyLimited` and
    `concurrencyQueueDurationMs`. A task still waiting after 15 minutes
    fails with `queue_expired` without starting, and nothing is charged.

    `schema` asks for the final answer as the object that JSON Schema
    describes.

    Args:
        idempotency_key (str | Unset):
        body (AgentTaskInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentDeviceError | ErrorResponse | AgentTaskStarted | Busy | ErrorResponse
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
            idempotency_key=idempotency_key,
        )
    ).parsed
