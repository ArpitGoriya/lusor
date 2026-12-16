from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.answer_hitl_input import AnswerHitlInput
from ...models.answer_hitl_result import AnswerHitlResult
from ...models.busy import Busy
from ...models.error_response import ErrorResponse
from ...types import Response


def _get_kwargs(
    id: str,
    *,
    body: AnswerHitlInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/sessions/{id}/hitl".format(
            id=quote(str(id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AnswerHitlResult | Busy | ErrorResponse | None:
    if response.status_code == 202:
        response_202 = AnswerHitlResult.from_dict(response.json())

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

    if response.status_code == 410:
        response_410 = ErrorResponse.from_dict(response.json())

        return response_410

    if response.status_code == 429:
        response_429 = Busy.from_dict(response.json())

        return response_429

    if response.status_code == 500:
        response_500 = ErrorResponse.from_dict(response.json())

        return response_500

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[AnswerHitlResult | Busy | ErrorResponse]:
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
    body: AnswerHitlInput,
) -> Response[AnswerHitlResult | Busy | ErrorResponse]:
    """Answer the agent's question (request_human)

     When the agent asks a question, the run pauses: the session's status
    becomes `awaiting_human` and its events include a `hitl_requested`
    event whose `data.correlation_id` identifies the question
    (`data.question`, and `data.options` when the agent offered
    answer labels). Post the answer here; the run resumes with your text
    as the reply. A question stays answerable until the session ends or
    a newer message supersedes it.

    Only plain questions can be answered here. A request for a secret
    (a `hitl_requested` event whose `data.kind` is `credential` or
    `2fa`) is answered only in the Lusor dashboard: any reply to it
    made with an API key returns `403` `secure_ask_dashboard_only` and
    stores nothing.

    A run created with an API key never reaches that state: when the
    agent asks for a secret, the run ends as `failed` with `error`
    `secret_required:<name>` (see `SessionV2.error`) instead of
    pausing, so there is nothing to answer. Save the secret in the
    workspace, then retry the run naming it in `secrets`.

    Retrying with the same text is idempotent (`idempotent: true`). A
    different answer to a question that was already answered returns
    `409`; the first answer stands.

    Workspace scope: `workspaceId` in the body, otherwise the workspace
    bound to the API key.

    **Retries:** safe without an `Idempotency-Key`: an answer is keyed by its `correlationId`, so a
    repeat is delivered once.

    Args:
        id (str):
        body (AnswerHitlInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AnswerHitlResult | Busy | ErrorResponse]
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
    body: AnswerHitlInput,
) -> AnswerHitlResult | Busy | ErrorResponse | None:
    """Answer the agent's question (request_human)

     When the agent asks a question, the run pauses: the session's status
    becomes `awaiting_human` and its events include a `hitl_requested`
    event whose `data.correlation_id` identifies the question
    (`data.question`, and `data.options` when the agent offered
    answer labels). Post the answer here; the run resumes with your text
    as the reply. A question stays answerable until the session ends or
    a newer message supersedes it.

    Only plain questions can be answered here. A request for a secret
    (a `hitl_requested` event whose `data.kind` is `credential` or
    `2fa`) is answered only in the Lusor dashboard: any reply to it
    made with an API key returns `403` `secure_ask_dashboard_only` and
    stores nothing.

    A run created with an API key never reaches that state: when the
    agent asks for a secret, the run ends as `failed` with `error`
    `secret_required:<name>` (see `SessionV2.error`) instead of
    pausing, so there is nothing to answer. Save the secret in the
    workspace, then retry the run naming it in `secrets`.

    Retrying with the same text is idempotent (`idempotent: true`). A
    different answer to a question that was already answered returns
    `409`; the first answer stands.

    Workspace scope: `workspaceId` in the body, otherwise the workspace
    bound to the API key.

    **Retries:** safe without an `Idempotency-Key`: an answer is keyed by its `correlationId`, so a
    repeat is delivered once.

    Args:
        id (str):
        body (AnswerHitlInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AnswerHitlResult | Busy | ErrorResponse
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
    body: AnswerHitlInput,
) -> Response[AnswerHitlResult | Busy | ErrorResponse]:
    """Answer the agent's question (request_human)

     When the agent asks a question, the run pauses: the session's status
    becomes `awaiting_human` and its events include a `hitl_requested`
    event whose `data.correlation_id` identifies the question
    (`data.question`, and `data.options` when the agent offered
    answer labels). Post the answer here; the run resumes with your text
    as the reply. A question stays answerable until the session ends or
    a newer message supersedes it.

    Only plain questions can be answered here. A request for a secret
    (a `hitl_requested` event whose `data.kind` is `credential` or
    `2fa`) is answered only in the Lusor dashboard: any reply to it
    made with an API key returns `403` `secure_ask_dashboard_only` and
    stores nothing.

    A run created with an API key never reaches that state: when the
    agent asks for a secret, the run ends as `failed` with `error`
    `secret_required:<name>` (see `SessionV2.error`) instead of
    pausing, so there is nothing to answer. Save the secret in the
    workspace, then retry the run naming it in `secrets`.

    Retrying with the same text is idempotent (`idempotent: true`). A
    different answer to a question that was already answered returns
    `409`; the first answer stands.

    Workspace scope: `workspaceId` in the body, otherwise the workspace
    bound to the API key.

    **Retries:** safe without an `Idempotency-Key`: an answer is keyed by its `correlationId`, so a
    repeat is delivered once.

    Args:
        id (str):
        body (AnswerHitlInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AnswerHitlResult | Busy | ErrorResponse]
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
    body: AnswerHitlInput,
) -> AnswerHitlResult | Busy | ErrorResponse | None:
    """Answer the agent's question (request_human)

     When the agent asks a question, the run pauses: the session's status
    becomes `awaiting_human` and its events include a `hitl_requested`
    event whose `data.correlation_id` identifies the question
    (`data.question`, and `data.options` when the agent offered
    answer labels). Post the answer here; the run resumes with your text
    as the reply. A question stays answerable until the session ends or
    a newer message supersedes it.

    Only plain questions can be answered here. A request for a secret
    (a `hitl_requested` event whose `data.kind` is `credential` or
    `2fa`) is answered only in the Lusor dashboard: any reply to it
    made with an API key returns `403` `secure_ask_dashboard_only` and
    stores nothing.

    A run created with an API key never reaches that state: when the
    agent asks for a secret, the run ends as `failed` with `error`
    `secret_required:<name>` (see `SessionV2.error`) instead of
    pausing, so there is nothing to answer. Save the secret in the
    workspace, then retry the run naming it in `secrets`.

    Retrying with the same text is idempotent (`idempotent: true`). A
    different answer to a question that was already answered returns
    `409`; the first answer stands.

    Workspace scope: `workspaceId` in the body, otherwise the workspace
    bound to the API key.

    **Retries:** safe without an `Idempotency-Key`: an answer is keyed by its `correlationId`, so a
    repeat is delivered once.

    Args:
        id (str):
        body (AnswerHitlInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AnswerHitlResult | Busy | ErrorResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
        )
    ).parsed
