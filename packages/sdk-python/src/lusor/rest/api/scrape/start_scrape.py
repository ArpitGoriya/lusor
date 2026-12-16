from http import HTTPStatus
from typing import Any

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_device_error import AgentDeviceError
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...models.scrape_task_input import ScrapeTaskInput
from ...models.scrape_task_started import ScrapeTaskStarted
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    body: ScrapeTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(idempotency_key, Unset):
        headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/scrape",
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted | None:
    if response.status_code == 202:
        response_202 = ScrapeTaskStarted.from_dict(response.json())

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
) -> Response[AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: ScrapeTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted]:
    """Read one screen of an app

     Opens an app, follows an `app://` address to a screen, and returns
    that screen as a document. The task is a session: the id is the
    session id, so `GET /v1/scrape/{id}` answers its status and document.

    It is mechanical: fixed rules follow the address (open the app, tap
    the row each path part names, confirm the screen moved on), and no
    model chooses a target. A path part the screen does not carry fails
    the task with that step named, rather than guessing or reading a
    different screen. Only the `{type: "json", schema}` format asks a
    model to read fields off the screen.

    Two addresses read the phone itself instead of a screen.
    `app://clipboard` returns the clipboard's text, and
    `app://notifications` lists the notifications the phone shows,
    newest first; `app://notifications/<app>` keeps one app's, named by
    its Lusor name or package (`app://notifications/com.whatsapp`). No
    app opens and no screen is read. They take `markdown`, `json` or
    both, and any other format is a `400 unsupported_format`. `json`
    returns a fixed object, `{text}` for the clipboard and
    `{notifications, truncated}` for notifications, calls no model and
    takes no `schema` or `prompt`. A system read costs no AI credits and
    adds none of the 4 credits of a `json` scrape; phone time is charged
    as for any task. It is not recorded, so its start returns no
    `liveViewUrl` and its result no `recordingUrl`. `app`, `freshLaunch`
    and `maxScreens` are a `400 bad_request`. An iPhone or a full-access
    Android phone reads its clipboard. Notifications are Android only:
    on an iPhone they are a `400 unsupported_address`. A phone that
    cannot answer fails the task with `not_supported`, and nothing is
    charged.

    The app opens wherever it was left and is backed out to its first
    screen. With `freshLaunch: true` it is stopped and launched cold
    instead, which skips the backing out. When the phone cannot stop the
    app, or the stop fails or is refused, the scrape backs out as by
    default.

    The phone is the workspace's only phone when it has one. A workspace
    with several phones passes `device`; without it the request is a
    `400` that lists the ids to choose from. A task holds its phone for
    its duration. A phone already running another task queues this one:
    it reads `processing` and starts when the phone frees, and its document's
    `metadata` then reports `concurrencyLimited` and
    `concurrencyQueueDurationMs`. A task still waiting after 15 minutes
    fails with `queue_expired` without starting, and nothing is charged.
    Phone time is charged as it is for a run.

    Args:
        idempotency_key (str | Unset):
        body (ScrapeTaskInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted]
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
    body: ScrapeTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted | None:
    """Read one screen of an app

     Opens an app, follows an `app://` address to a screen, and returns
    that screen as a document. The task is a session: the id is the
    session id, so `GET /v1/scrape/{id}` answers its status and document.

    It is mechanical: fixed rules follow the address (open the app, tap
    the row each path part names, confirm the screen moved on), and no
    model chooses a target. A path part the screen does not carry fails
    the task with that step named, rather than guessing or reading a
    different screen. Only the `{type: "json", schema}` format asks a
    model to read fields off the screen.

    Two addresses read the phone itself instead of a screen.
    `app://clipboard` returns the clipboard's text, and
    `app://notifications` lists the notifications the phone shows,
    newest first; `app://notifications/<app>` keeps one app's, named by
    its Lusor name or package (`app://notifications/com.whatsapp`). No
    app opens and no screen is read. They take `markdown`, `json` or
    both, and any other format is a `400 unsupported_format`. `json`
    returns a fixed object, `{text}` for the clipboard and
    `{notifications, truncated}` for notifications, calls no model and
    takes no `schema` or `prompt`. A system read costs no AI credits and
    adds none of the 4 credits of a `json` scrape; phone time is charged
    as for any task. It is not recorded, so its start returns no
    `liveViewUrl` and its result no `recordingUrl`. `app`, `freshLaunch`
    and `maxScreens` are a `400 bad_request`. An iPhone or a full-access
    Android phone reads its clipboard. Notifications are Android only:
    on an iPhone they are a `400 unsupported_address`. A phone that
    cannot answer fails the task with `not_supported`, and nothing is
    charged.

    The app opens wherever it was left and is backed out to its first
    screen. With `freshLaunch: true` it is stopped and launched cold
    instead, which skips the backing out. When the phone cannot stop the
    app, or the stop fails or is refused, the scrape backs out as by
    default.

    The phone is the workspace's only phone when it has one. A workspace
    with several phones passes `device`; without it the request is a
    `400` that lists the ids to choose from. A task holds its phone for
    its duration. A phone already running another task queues this one:
    it reads `processing` and starts when the phone frees, and its document's
    `metadata` then reports `concurrencyLimited` and
    `concurrencyQueueDurationMs`. A task still waiting after 15 minutes
    fails with `queue_expired` without starting, and nothing is charged.
    Phone time is charged as it is for a run.

    Args:
        idempotency_key (str | Unset):
        body (ScrapeTaskInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted
    """

    return sync_detailed(
        client=client,
        body=body,
        idempotency_key=idempotency_key,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: ScrapeTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> Response[AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted]:
    """Read one screen of an app

     Opens an app, follows an `app://` address to a screen, and returns
    that screen as a document. The task is a session: the id is the
    session id, so `GET /v1/scrape/{id}` answers its status and document.

    It is mechanical: fixed rules follow the address (open the app, tap
    the row each path part names, confirm the screen moved on), and no
    model chooses a target. A path part the screen does not carry fails
    the task with that step named, rather than guessing or reading a
    different screen. Only the `{type: "json", schema}` format asks a
    model to read fields off the screen.

    Two addresses read the phone itself instead of a screen.
    `app://clipboard` returns the clipboard's text, and
    `app://notifications` lists the notifications the phone shows,
    newest first; `app://notifications/<app>` keeps one app's, named by
    its Lusor name or package (`app://notifications/com.whatsapp`). No
    app opens and no screen is read. They take `markdown`, `json` or
    both, and any other format is a `400 unsupported_format`. `json`
    returns a fixed object, `{text}` for the clipboard and
    `{notifications, truncated}` for notifications, calls no model and
    takes no `schema` or `prompt`. A system read costs no AI credits and
    adds none of the 4 credits of a `json` scrape; phone time is charged
    as for any task. It is not recorded, so its start returns no
    `liveViewUrl` and its result no `recordingUrl`. `app`, `freshLaunch`
    and `maxScreens` are a `400 bad_request`. An iPhone or a full-access
    Android phone reads its clipboard. Notifications are Android only:
    on an iPhone they are a `400 unsupported_address`. A phone that
    cannot answer fails the task with `not_supported`, and nothing is
    charged.

    The app opens wherever it was left and is backed out to its first
    screen. With `freshLaunch: true` it is stopped and launched cold
    instead, which skips the backing out. When the phone cannot stop the
    app, or the stop fails or is refused, the scrape backs out as by
    default.

    The phone is the workspace's only phone when it has one. A workspace
    with several phones passes `device`; without it the request is a
    `400` that lists the ids to choose from. A task holds its phone for
    its duration. A phone already running another task queues this one:
    it reads `processing` and starts when the phone frees, and its document's
    `metadata` then reports `concurrencyLimited` and
    `concurrencyQueueDurationMs`. A task still waiting after 15 minutes
    fails with `queue_expired` without starting, and nothing is charged.
    Phone time is charged as it is for a run.

    Args:
        idempotency_key (str | Unset):
        body (ScrapeTaskInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted]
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
    body: ScrapeTaskInput,
    idempotency_key: str | Unset = UNSET,
) -> AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted | None:
    """Read one screen of an app

     Opens an app, follows an `app://` address to a screen, and returns
    that screen as a document. The task is a session: the id is the
    session id, so `GET /v1/scrape/{id}` answers its status and document.

    It is mechanical: fixed rules follow the address (open the app, tap
    the row each path part names, confirm the screen moved on), and no
    model chooses a target. A path part the screen does not carry fails
    the task with that step named, rather than guessing or reading a
    different screen. Only the `{type: "json", schema}` format asks a
    model to read fields off the screen.

    Two addresses read the phone itself instead of a screen.
    `app://clipboard` returns the clipboard's text, and
    `app://notifications` lists the notifications the phone shows,
    newest first; `app://notifications/<app>` keeps one app's, named by
    its Lusor name or package (`app://notifications/com.whatsapp`). No
    app opens and no screen is read. They take `markdown`, `json` or
    both, and any other format is a `400 unsupported_format`. `json`
    returns a fixed object, `{text}` for the clipboard and
    `{notifications, truncated}` for notifications, calls no model and
    takes no `schema` or `prompt`. A system read costs no AI credits and
    adds none of the 4 credits of a `json` scrape; phone time is charged
    as for any task. It is not recorded, so its start returns no
    `liveViewUrl` and its result no `recordingUrl`. `app`, `freshLaunch`
    and `maxScreens` are a `400 bad_request`. An iPhone or a full-access
    Android phone reads its clipboard. Notifications are Android only:
    on an iPhone they are a `400 unsupported_address`. A phone that
    cannot answer fails the task with `not_supported`, and nothing is
    charged.

    The app opens wherever it was left and is backed out to its first
    screen. With `freshLaunch: true` it is stopped and launched cold
    instead, which skips the backing out. When the phone cannot stop the
    app, or the stop fails or is refused, the scrape backs out as by
    default.

    The phone is the workspace's only phone when it has one. A workspace
    with several phones passes `device`; without it the request is a
    `400` that lists the ids to choose from. A task holds its phone for
    its duration. A phone already running another task queues this one:
    it reads `processing` and starts when the phone frees, and its document's
    `metadata` then reports `concurrencyLimited` and
    `concurrencyQueueDurationMs`. A task still waiting after 15 minutes
    fails with `queue_expired` without starting, and nothing is charged.
    Phone time is charged as it is for a run.

    Args:
        idempotency_key (str | Unset):
        body (ScrapeTaskInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AgentDeviceError | ErrorResponse | Busy | ErrorResponse | ScrapeTaskStarted
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
            idempotency_key=idempotency_key,
        )
    ).parsed
