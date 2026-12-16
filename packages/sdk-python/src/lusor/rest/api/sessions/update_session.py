from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.session_detail import SessionDetail
from ...models.update_session_input import UpdateSessionInput
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    id: str,
    *,
    body: UpdateSessionInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "patch",
        "url": "/v1/sessions/{id}".format(
            id=quote(str(id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail | None:
    if response.status_code == 200:
        response_200 = SessionDetail.from_dict(response.json())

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
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail]:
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
    body: UpdateSessionInput,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail]:
    """Rename a session

     Sets the session's display name. Send `name: null` to clear it, so
    the name is derived from the prompt again. Returns the updated
    session.

    Workspace scope is resolved from `workspaceId` in the JSON body, or
    the workspace bound to the API key, so API-key callers may omit it.

    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (str):
        body (UpdateSessionInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail]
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
    body: UpdateSessionInput,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail | None:
    """Rename a session

     Sets the session's display name. Send `name: null` to clear it, so
    the name is derived from the prompt again. Returns the updated
    session.

    Workspace scope is resolved from `workspaceId` in the JSON body, or
    the workspace bound to the API key, so API-key callers may omit it.

    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (str):
        body (UpdateSessionInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail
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
    body: UpdateSessionInput,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail]:
    """Rename a session

     Sets the session's display name. Send `name: null` to clear it, so
    the name is derived from the prompt again. Returns the updated
    session.

    Workspace scope is resolved from `workspaceId` in the JSON body, or
    the workspace bound to the API key, so API-key callers may omit it.

    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (str):
        body (UpdateSessionInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail]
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
    body: UpdateSessionInput,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail | None:
    """Rename a session

     Sets the session's display name. Send `name: null` to clear it, so
    the name is derived from the prompt again. Returns the updated
    session.

    Workspace scope is resolved from `workspaceId` in the JSON body, or
    the workspace bound to the API key, so API-key callers may omit it.

    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (str):
        body (UpdateSessionInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | SessionDetail
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
        )
    ).parsed
