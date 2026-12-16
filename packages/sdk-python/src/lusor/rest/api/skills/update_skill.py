from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.skill import Skill
from ...models.update_skill_body import UpdateSkillBody
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    id: str,
    *,
    body: UpdateSkillBody,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "patch",
        "url": "/v1/skills/{id}".format(
            id=quote(str(id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill | None:
    if response.status_code == 200:
        response_200 = Skill.from_dict(response.json())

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

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill]:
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
    body: UpdateSkillBody,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill]:
    """Update a skill

     Partial update. When `clientRevision` is supplied the update is applied only if it is newer than the
    stored revision — this orders concurrent PATCHes (e.g. an in-flight autosave racing the Skills
    panel's unload flush) so an older request landing last cannot revert newer values. A stale revision
    returns the current row.
    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (str):
        body (UpdateSkillBody):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill]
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
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: UpdateSkillBody,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill | None:
    """Update a skill

     Partial update. When `clientRevision` is supplied the update is applied only if it is newer than the
    stored revision — this orders concurrent PATCHes (e.g. an in-flight autosave racing the Skills
    panel's unload flush) so an older request landing last cannot revert newer values. A stale revision
    returns the current row.
    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (str):
        body (UpdateSkillBody):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill
    """

    return sync_detailed(
        id=id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: UpdateSkillBody,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill]:
    """Update a skill

     Partial update. When `clientRevision` is supplied the update is applied only if it is newer than the
    stored revision — this orders concurrent PATCHes (e.g. an in-flight autosave racing the Skills
    panel's unload flush) so an older request landing last cannot revert newer values. A stale revision
    returns the current row.
    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (str):
        body (UpdateSkillBody):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: str,
    *,
    client: AuthenticatedClient | Client,
    body: UpdateSkillBody,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill | None:
    """Update a skill

     Partial update. When `clientRevision` is supplied the update is applied only if it is newer than the
    stored revision — this orders concurrent PATCHes (e.g. an in-flight autosave racing the Skills
    panel's unload flush) so an older request landing last cannot revert newer values. A stale revision
    returns the current row.
    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (str):
        body (UpdateSkillBody):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | Skill
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
        )
    ).parsed
