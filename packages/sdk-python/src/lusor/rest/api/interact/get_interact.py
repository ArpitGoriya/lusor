from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.interact_status import InteractStatus
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: str,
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
        "method": "get",
        "url": "/v1/interact/{id}".format(
            id=quote(str(id), safe=""),
        ),
        "params": params,
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | InteractStatus | None:
    if response.status_code == 200:
        response_200 = InteractStatus.from_dict(response.json())

        return response_200

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | InteractStatus]:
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
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | InteractStatus]:
    """Get an interact turn's status and result

     `status` is `processing` while the turn waits for its phone or
    works, `awaiting_human` when it stopped to ask a question, and
    `completed`, `failed` or `cancelled` once it ended.

    A completed turn answers `output` as text. A script's return value
    is rendered as JSON text unless it is already text; no value returns
    `null`. An agent answer with a `schema` is also rendered as JSON text.
    A `direct` turn answers its action results as JSON text: one
    `DirectActionResult` for one action, a list for a list. A `state`
    result carries `seq` and `elements` with per-element generational
    `ref` (`e0`, `e1`, …) for `tap` and `fill`. When a `direct` turn
    fails on `stale_ref`, `error` starts with `stale_ref:` and `output`
    carries the failed `DirectActionResult` JSON (including `code`,
    `ref`, `expectedSeq`, `currentSeq`, and fresh `screen`) so you can
    retry without an extra `state` call. A
    `screenshot` result's picture is an `https` link valid for up to 24
    hours, or an inline `data:image/png;base64,…` URL.
    `error` says why the latest turn failed. `recordingUrl` is the original
    task's recording, which on a task `POST /v1/interact` started also
    holds its turns. A completed turn
    sent with `formats` also answers `data`, the document of the screen
    it ended on. If that screen could not be read, the turn still
    completes with its `output`, `data` is absent, `error` says why, and
    the read is not charged. On a task `POST /v1/interact` started, the
    first turn is the one that opened the address.

    Args:
        id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | InteractStatus]
    """

    kwargs = _get_kwargs(
        id=id,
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
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | InteractStatus | None:
    """Get an interact turn's status and result

     `status` is `processing` while the turn waits for its phone or
    works, `awaiting_human` when it stopped to ask a question, and
    `completed`, `failed` or `cancelled` once it ended.

    A completed turn answers `output` as text. A script's return value
    is rendered as JSON text unless it is already text; no value returns
    `null`. An agent answer with a `schema` is also rendered as JSON text.
    A `direct` turn answers its action results as JSON text: one
    `DirectActionResult` for one action, a list for a list. A `state`
    result carries `seq` and `elements` with per-element generational
    `ref` (`e0`, `e1`, …) for `tap` and `fill`. When a `direct` turn
    fails on `stale_ref`, `error` starts with `stale_ref:` and `output`
    carries the failed `DirectActionResult` JSON (including `code`,
    `ref`, `expectedSeq`, `currentSeq`, and fresh `screen`) so you can
    retry without an extra `state` call. A
    `screenshot` result's picture is an `https` link valid for up to 24
    hours, or an inline `data:image/png;base64,…` URL.
    `error` says why the latest turn failed. `recordingUrl` is the original
    task's recording, which on a task `POST /v1/interact` started also
    holds its turns. A completed turn
    sent with `formats` also answers `data`, the document of the screen
    it ended on. If that screen could not be read, the turn still
    completes with its `output`, `data` is absent, `error` says why, and
    the read is not charged. On a task `POST /v1/interact` started, the
    first turn is the one that opened the address.

    Args:
        id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | InteractStatus
    """

    return sync_detailed(
        id=id,
        client=client,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | InteractStatus]:
    """Get an interact turn's status and result

     `status` is `processing` while the turn waits for its phone or
    works, `awaiting_human` when it stopped to ask a question, and
    `completed`, `failed` or `cancelled` once it ended.

    A completed turn answers `output` as text. A script's return value
    is rendered as JSON text unless it is already text; no value returns
    `null`. An agent answer with a `schema` is also rendered as JSON text.
    A `direct` turn answers its action results as JSON text: one
    `DirectActionResult` for one action, a list for a list. A `state`
    result carries `seq` and `elements` with per-element generational
    `ref` (`e0`, `e1`, …) for `tap` and `fill`. When a `direct` turn
    fails on `stale_ref`, `error` starts with `stale_ref:` and `output`
    carries the failed `DirectActionResult` JSON (including `code`,
    `ref`, `expectedSeq`, `currentSeq`, and fresh `screen`) so you can
    retry without an extra `state` call. A
    `screenshot` result's picture is an `https` link valid for up to 24
    hours, or an inline `data:image/png;base64,…` URL.
    `error` says why the latest turn failed. `recordingUrl` is the original
    task's recording, which on a task `POST /v1/interact` started also
    holds its turns. A completed turn
    sent with `formats` also answers `data`, the document of the screen
    it ended on. If that screen could not be read, the turn still
    completes with its `output`, `data` is absent, `error` says why, and
    the read is not charged. On a task `POST /v1/interact` started, the
    first turn is the one that opened the address.

    Args:
        id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | InteractStatus]
    """

    kwargs = _get_kwargs(
        id=id,
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | InteractStatus | None:
    """Get an interact turn's status and result

     `status` is `processing` while the turn waits for its phone or
    works, `awaiting_human` when it stopped to ask a question, and
    `completed`, `failed` or `cancelled` once it ended.

    A completed turn answers `output` as text. A script's return value
    is rendered as JSON text unless it is already text; no value returns
    `null`. An agent answer with a `schema` is also rendered as JSON text.
    A `direct` turn answers its action results as JSON text: one
    `DirectActionResult` for one action, a list for a list. A `state`
    result carries `seq` and `elements` with per-element generational
    `ref` (`e0`, `e1`, …) for `tap` and `fill`. When a `direct` turn
    fails on `stale_ref`, `error` starts with `stale_ref:` and `output`
    carries the failed `DirectActionResult` JSON (including `code`,
    `ref`, `expectedSeq`, `currentSeq`, and fresh `screen`) so you can
    retry without an extra `state` call. A
    `screenshot` result's picture is an `https` link valid for up to 24
    hours, or an inline `data:image/png;base64,…` URL.
    `error` says why the latest turn failed. `recordingUrl` is the original
    task's recording, which on a task `POST /v1/interact` started also
    holds its turns. A completed turn
    sent with `formats` also answers `data`, the document of the screen
    it ended on. If that screen could not be read, the turn still
    completes with its `output`, `data` is absent, `error` says why, and
    the read is not charged. On a task `POST /v1/interact` started, the
    first turn is the one that opened the address.

    Args:
        id (str):
        workspace_id (UUID | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | InteractStatus
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            workspace_id=workspace_id,
        )
    ).parsed
