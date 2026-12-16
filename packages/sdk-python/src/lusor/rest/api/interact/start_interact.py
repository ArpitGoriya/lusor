from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...models.interact_input import InteractInput
from ...models.interact_started import InteractStarted
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: str,
    *,
    body: InteractInput,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/interact/{id}".format(
            id=quote(str(id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Busy | ErrorResponse | InteractStarted | None:
    if response.status_code == 202:
        response_202 = InteractStarted.from_dict(response.json())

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

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[Busy | ErrorResponse | InteractStarted]:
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
    body: InteractInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[Busy | ErrorResponse | InteractStarted]:
    """Keep working on the screen a task left open

     Send a `prompt` for the agent, a `code` script or `direct` phone
    actions for the screen an `agent`, `scrape` or `interact` task ended
    on. A script runs in isolation with the `page` object, without a
    model. `direct` runs one action or a list of them in order, with no
    model and no script runner. Each continues the task's own session
    and returns its id, so the three mix on one task. Read the turn with
    `GET /v1/interact/{id}`.

    The phone is not held between calls: each turn takes it again. A
    phone busy with another run answers `429 device_busy`; a task whose
    own run is still going answers `409 task_running`. An id that is not
    an `agent`, `scrape` or `interact` task in this workspace is a `404`.

    A turn returns no viewer link. On a task `POST /v1/interact`
    started, the turn adds to the task's recording; a turn on an
    `agent` or `scrape` task is not recorded. Where
    scripts are not enabled, a body with `code` answers `400 code_not_supported`;
    where direct actions are not enabled, a body with `direct` answers
    `400 direct_not_supported`.

    With `formats`, a completed turn also returns the document of the
    screen it ended on, read once in scrape's formats, without walking
    from the app's first screen. That read is charged as a one-screen
    scrape: 1 credit, plus 4 for `{type: "json"}`, on top of the turn.

    Before an iPhone tap, swipe, scroll or text, the phone's passcode or
    Face ID prompt is closed once by its close control and the screen
    read again. With `haltOnInterruption: true` the action is refused
    instead, and nothing is pressed.

    A turn works on the screen the task left open and never reopens the
    app, so `freshLaunch` is a `400 bad_request` here: send it with `url`
    on `POST /v1/interact`.

    Args:
        id (str):
        idempotency_key (str | Unset):
        body (InteractInput): Send exactly one of `prompt`, `code` and `direct`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | InteractStarted]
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
    body: InteractInput,
    idempotency_key: str | Unset = UNSET,
) -> Busy | ErrorResponse | InteractStarted | None:
    """Keep working on the screen a task left open

     Send a `prompt` for the agent, a `code` script or `direct` phone
    actions for the screen an `agent`, `scrape` or `interact` task ended
    on. A script runs in isolation with the `page` object, without a
    model. `direct` runs one action or a list of them in order, with no
    model and no script runner. Each continues the task's own session
    and returns its id, so the three mix on one task. Read the turn with
    `GET /v1/interact/{id}`.

    The phone is not held between calls: each turn takes it again. A
    phone busy with another run answers `429 device_busy`; a task whose
    own run is still going answers `409 task_running`. An id that is not
    an `agent`, `scrape` or `interact` task in this workspace is a `404`.

    A turn returns no viewer link. On a task `POST /v1/interact`
    started, the turn adds to the task's recording; a turn on an
    `agent` or `scrape` task is not recorded. Where
    scripts are not enabled, a body with `code` answers `400 code_not_supported`;
    where direct actions are not enabled, a body with `direct` answers
    `400 direct_not_supported`.

    With `formats`, a completed turn also returns the document of the
    screen it ended on, read once in scrape's formats, without walking
    from the app's first screen. That read is charged as a one-screen
    scrape: 1 credit, plus 4 for `{type: "json"}`, on top of the turn.

    Before an iPhone tap, swipe, scroll or text, the phone's passcode or
    Face ID prompt is closed once by its close control and the screen
    read again. With `haltOnInterruption: true` the action is refused
    instead, and nothing is pressed.

    A turn works on the screen the task left open and never reopens the
    app, so `freshLaunch` is a `400 bad_request` here: send it with `url`
    on `POST /v1/interact`.

    Args:
        id (str):
        idempotency_key (str | Unset):
        body (InteractInput): Send exactly one of `prompt`, `code` and `direct`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | InteractStarted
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
    body: InteractInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[Busy | ErrorResponse | InteractStarted]:
    """Keep working on the screen a task left open

     Send a `prompt` for the agent, a `code` script or `direct` phone
    actions for the screen an `agent`, `scrape` or `interact` task ended
    on. A script runs in isolation with the `page` object, without a
    model. `direct` runs one action or a list of them in order, with no
    model and no script runner. Each continues the task's own session
    and returns its id, so the three mix on one task. Read the turn with
    `GET /v1/interact/{id}`.

    The phone is not held between calls: each turn takes it again. A
    phone busy with another run answers `429 device_busy`; a task whose
    own run is still going answers `409 task_running`. An id that is not
    an `agent`, `scrape` or `interact` task in this workspace is a `404`.

    A turn returns no viewer link. On a task `POST /v1/interact`
    started, the turn adds to the task's recording; a turn on an
    `agent` or `scrape` task is not recorded. Where
    scripts are not enabled, a body with `code` answers `400 code_not_supported`;
    where direct actions are not enabled, a body with `direct` answers
    `400 direct_not_supported`.

    With `formats`, a completed turn also returns the document of the
    screen it ended on, read once in scrape's formats, without walking
    from the app's first screen. That read is charged as a one-screen
    scrape: 1 credit, plus 4 for `{type: "json"}`, on top of the turn.

    Before an iPhone tap, swipe, scroll or text, the phone's passcode or
    Face ID prompt is closed once by its close control and the screen
    read again. With `haltOnInterruption: true` the action is refused
    instead, and nothing is pressed.

    A turn works on the screen the task left open and never reopens the
    app, so `freshLaunch` is a `400 bad_request` here: send it with `url`
    on `POST /v1/interact`.

    Args:
        id (str):
        idempotency_key (str | Unset):
        body (InteractInput): Send exactly one of `prompt`, `code` and `direct`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | InteractStarted]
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
    body: InteractInput,
    idempotency_key: str | Unset = UNSET,
) -> Busy | ErrorResponse | InteractStarted | None:
    """Keep working on the screen a task left open

     Send a `prompt` for the agent, a `code` script or `direct` phone
    actions for the screen an `agent`, `scrape` or `interact` task ended
    on. A script runs in isolation with the `page` object, without a
    model. `direct` runs one action or a list of them in order, with no
    model and no script runner. Each continues the task's own session
    and returns its id, so the three mix on one task. Read the turn with
    `GET /v1/interact/{id}`.

    The phone is not held between calls: each turn takes it again. A
    phone busy with another run answers `429 device_busy`; a task whose
    own run is still going answers `409 task_running`. An id that is not
    an `agent`, `scrape` or `interact` task in this workspace is a `404`.

    A turn returns no viewer link. On a task `POST /v1/interact`
    started, the turn adds to the task's recording; a turn on an
    `agent` or `scrape` task is not recorded. Where
    scripts are not enabled, a body with `code` answers `400 code_not_supported`;
    where direct actions are not enabled, a body with `direct` answers
    `400 direct_not_supported`.

    With `formats`, a completed turn also returns the document of the
    screen it ended on, read once in scrape's formats, without walking
    from the app's first screen. That read is charged as a one-screen
    scrape: 1 credit, plus 4 for `{type: "json"}`, on top of the turn.

    Before an iPhone tap, swipe, scroll or text, the phone's passcode or
    Face ID prompt is closed once by its close control and the screen
    read again. With `haltOnInterruption: true` the action is refused
    instead, and nothing is pressed.

    A turn works on the screen the task left open and never reopens the
    app, so `freshLaunch` is a `400 bad_request` here: send it with `url`
    on `POST /v1/interact`.

    Args:
        id (str):
        idempotency_key (str | Unset):
        body (InteractInput): Send exactly one of `prompt`, `code` and `direct`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | InteractStarted
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
            idempotency_key=idempotency_key,
        )
    ).parsed
