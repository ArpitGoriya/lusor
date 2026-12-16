from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.retarget_agent_queue_response_200 import RetargetAgentQueueResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...models.workspace_scope_input import WorkspaceScopeInput
from ...types import UNSET, Response, Unset


def _get_kwargs(
    id: UUID,
    *,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/agents/{id}/queue/retarget".format(
            id=quote(str(id), safe=""),
        ),
    }

    if not isinstance(body, Unset):
        _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200 | None:
    if response.status_code == 200:
        response_200 = RetargetAgentQueueResponse200.from_dict(response.json())

        return response_200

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

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200]:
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
    body: WorkspaceScopeInput | Unset = UNSET,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200]:
    """Move an agent's waiting turns onto its current phone

     After the agent's phone is replaced (`PATCH /v1/agents/{id}`), its
    turns still queued on the old phone keep waiting there. This moves
    them: each is cancelled on the old phone and sent again, as a new
    session, on the agent's current phone. `stranded` counts turns
    whose re-send failed; they stay queued on the old phone. With
    `deviceCheckFailed`, phone status could not be read and nothing was
    moved: retry.

    Args:
        id (UUID):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200 | None:
    """Move an agent's waiting turns onto its current phone

     After the agent's phone is replaced (`PATCH /v1/agents/{id}`), its
    turns still queued on the old phone keep waiting there. This moves
    them: each is cancelled on the old phone and sent again, as a new
    session, on the agent's current phone. `stranded` counts turns
    whose re-send failed; they stay queued on the old phone. With
    `deviceCheckFailed`, phone status could not be read and nothing was
    moved: retry.

    Args:
        id (UUID):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200
    """

    return sync_detailed(
        id=id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200]:
    """Move an agent's waiting turns onto its current phone

     After the agent's phone is replaced (`PATCH /v1/agents/{id}`), its
    turns still queued on the old phone keep waiting there. This moves
    them: each is cancelled on the old phone and sent again, as a new
    session, on the agent's current phone. `stranded` counts turns
    whose re-send failed; they stay queued on the old phone. With
    `deviceCheckFailed`, phone status could not be read and nothing was
    moved: retry.

    Args:
        id (UUID):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: WorkspaceScopeInput | Unset = UNSET,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200 | None:
    """Move an agent's waiting turns onto its current phone

     After the agent's phone is replaced (`PATCH /v1/agents/{id}`), its
    turns still queued on the old phone keep waiting there. This moves
    them: each is cancelled on the old phone and sent again, as a new
    session, on the agent's current phone. `stranded` counts turns
    whose re-send failed; they stay queued on the old phone. With
    `deviceCheckFailed`, phone status could not be read and nothing was
    moved: retry.

    Args:
        id (UUID):
        body (WorkspaceScopeInput | Unset):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | RetargetAgentQueueResponse200
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
        )
    ).parsed
