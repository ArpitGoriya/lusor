from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.agent_skill_input import AgentSkillInput
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...models.set_agent_skill_response_200 import SetAgentSkillResponse200
from ...types import Response


def _get_kwargs(
    id: UUID,
    skill_id: UUID,
    *,
    body: AgentSkillInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "put",
        "url": "/v1/agents/{id}/skills/{skill_id}".format(
            id=quote(str(id), safe=""),
            skill_id=quote(str(skill_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Busy | ErrorResponse | SetAgentSkillResponse200 | None:
    if response.status_code == 200:
        response_200 = SetAgentSkillResponse200.from_dict(response.json())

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

    if response.status_code == 422:
        response_422 = ErrorResponse.from_dict(response.json())

        return response_422

    if response.status_code == 429:
        response_429 = Busy.from_dict(response.json())

        return response_429

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[Busy | ErrorResponse | SetAgentSkillResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    id: UUID,
    skill_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: AgentSkillInput,
) -> Response[Busy | ErrorResponse | SetAgentSkillResponse200]:
    """Turn one skill on or off for an agent

     Turns the skill `skillId` on (`enabled: true`) or off
    (`enabled: false`) for this agent, and returns the ids of the
    agent's skills that are now off.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same state.

    Args:
        id (UUID):
        skill_id (UUID):
        body (AgentSkillInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | SetAgentSkillResponse200]
    """

    kwargs = _get_kwargs(
        id=id,
        skill_id=skill_id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    id: UUID,
    skill_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: AgentSkillInput,
) -> Busy | ErrorResponse | SetAgentSkillResponse200 | None:
    """Turn one skill on or off for an agent

     Turns the skill `skillId` on (`enabled: true`) or off
    (`enabled: false`) for this agent, and returns the ids of the
    agent's skills that are now off.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same state.

    Args:
        id (UUID):
        skill_id (UUID):
        body (AgentSkillInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | SetAgentSkillResponse200
    """

    return sync_detailed(
        id=id,
        skill_id=skill_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    id: UUID,
    skill_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: AgentSkillInput,
) -> Response[Busy | ErrorResponse | SetAgentSkillResponse200]:
    """Turn one skill on or off for an agent

     Turns the skill `skillId` on (`enabled: true`) or off
    (`enabled: false`) for this agent, and returns the ids of the
    agent's skills that are now off.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same state.

    Args:
        id (UUID):
        skill_id (UUID):
        body (AgentSkillInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[Busy | ErrorResponse | SetAgentSkillResponse200]
    """

    kwargs = _get_kwargs(
        id=id,
        skill_id=skill_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: UUID,
    skill_id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: AgentSkillInput,
) -> Busy | ErrorResponse | SetAgentSkillResponse200 | None:
    """Turn one skill on or off for an agent

     Turns the skill `skillId` on (`enabled: true`) or off
    (`enabled: false`) for this agent, and returns the ids of the
    agent's skills that are now off.

    **Retries:** safe without an `Idempotency-Key`: a repeat converges on the same state.

    Args:
        id (UUID):
        skill_id (UUID):
        body (AgentSkillInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Busy | ErrorResponse | SetAgentSkillResponse200
    """

    return (
        await asyncio_detailed(
            id=id,
            skill_id=skill_id,
            client=client,
            body=body,
        )
    ).parsed
