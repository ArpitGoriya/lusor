from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.create_routine_response_201 import CreateRoutineResponse201
from ...models.error_response import ErrorResponse
from ...models.routine_create_input import RoutineCreateInput
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    agent_id: UUID,
    *,
    body: RoutineCreateInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/agents/{agent_id}/routines".format(
            workspace_id=quote(str(workspace_id), safe=""),
            agent_id=quote(str(agent_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 201:
        response_201 = CreateRoutineResponse201.from_dict(response.json())

        return response_201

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

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    agent_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: RoutineCreateInput,
) -> Response[CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Create a routine

     Runs `prompt` as a new turn of the agent every `cadenceMinutes`
    (5 to 525600), first at `firstRunAt` (default: one cadence from
    now). Each run uses the agent's phone and is billed like any other
    turn. A routine runs as the user who created it (for an API key, the
    user who created the key) and stops when that user loses access to
    the workspace. The plan limits how many routines a workspace has
    (402 `routine_limit`).

    An API key may manage routines in its own workspace; a signed-in
    user needs the admin or member role.

    **Retries:** not safe: each call creates another routine. List the agent's routines before retrying.

    Args:
        workspace_id (UUID):
        agent_id (UUID):
        body (RoutineCreateInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        agent_id=agent_id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    agent_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: RoutineCreateInput,
) -> CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Create a routine

     Runs `prompt` as a new turn of the agent every `cadenceMinutes`
    (5 to 525600), first at `firstRunAt` (default: one cadence from
    now). Each run uses the agent's phone and is billed like any other
    turn. A routine runs as the user who created it (for an API key, the
    user who created the key) and stops when that user loses access to
    the workspace. The plan limits how many routines a workspace has
    (402 `routine_limit`).

    An API key may manage routines in its own workspace; a signed-in
    user needs the admin or member role.

    **Retries:** not safe: each call creates another routine. List the agent's routines before retrying.

    Args:
        workspace_id (UUID):
        agent_id (UUID):
        body (RoutineCreateInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        agent_id=agent_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    agent_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: RoutineCreateInput,
) -> Response[CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Create a routine

     Runs `prompt` as a new turn of the agent every `cadenceMinutes`
    (5 to 525600), first at `firstRunAt` (default: one cadence from
    now). Each run uses the agent's phone and is billed like any other
    turn. A routine runs as the user who created it (for an API key, the
    user who created the key) and stops when that user loses access to
    the workspace. The plan limits how many routines a workspace has
    (402 `routine_limit`).

    An API key may manage routines in its own workspace; a signed-in
    user needs the admin or member role.

    **Retries:** not safe: each call creates another routine. List the agent's routines before retrying.

    Args:
        workspace_id (UUID):
        agent_id (UUID):
        body (RoutineCreateInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        agent_id=agent_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    agent_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: RoutineCreateInput,
) -> CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Create a routine

     Runs `prompt` as a new turn of the agent every `cadenceMinutes`
    (5 to 525600), first at `firstRunAt` (default: one cadence from
    now). Each run uses the agent's phone and is billed like any other
    turn. A routine runs as the user who created it (for an API key, the
    user who created the key) and stops when that user loses access to
    the workspace. The plan limits how many routines a workspace has
    (402 `routine_limit`).

    An API key may manage routines in its own workspace; a signed-in
    user needs the admin or member role.

    **Retries:** not safe: each call creates another routine. List the agent's routines before retrying.

    Args:
        workspace_id (UUID):
        agent_id (UUID):
        body (RoutineCreateInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CreateRoutineResponse201 | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            agent_id=agent_id,
            client=client,
            body=body,
        )
    ).parsed
