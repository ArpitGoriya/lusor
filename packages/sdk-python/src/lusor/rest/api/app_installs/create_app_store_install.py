from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.app_store_install_input import AppStoreInstallInput
from ...models.app_store_install_response import AppStoreInstallResponse
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: AppStoreInstallInput,
    idempotency_key: UUID,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/app-store-installs".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 202:
        response_202 = AppStoreInstallResponse.from_dict(response.json())

        return response_202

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

    if response.status_code == 403:
        response_403 = ErrorResponse.from_dict(response.json())

        return response_403

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if response.status_code == 422:
        response_422 = ErrorResponse.from_dict(response.json())

        return response_422

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: AppStoreInstallInput,
    idempotency_key: UUID,
) -> Response[AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Install catalog apps on an iPhone from the App Store

     Starts an agent turn on the iPhone that installs the named catalog
    apps from the App Store. `agentId` picks the agent; without it, the
    agent that uses the iPhone runs it (the workspace's primary agent
    when none does). Follow it as any run, under
    `GET /v1/sessions/{id}` with the returned `sessionId`.
    `409`: `phone_busy`, `agent_choice_required`,
    `agent_not_on_phone` or `no_agent_on_phone`; `422
    unsupported_platform` for a phone that is not an iPhone.

    **Retries:** safe: the required UUID `Idempotency-Key` returns the same run on a repeat.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (UUID):
        body (AppStoreInstallInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
        idempotency_key=idempotency_key,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: AppStoreInstallInput,
    idempotency_key: UUID,
) -> AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Install catalog apps on an iPhone from the App Store

     Starts an agent turn on the iPhone that installs the named catalog
    apps from the App Store. `agentId` picks the agent; without it, the
    agent that uses the iPhone runs it (the workspace's primary agent
    when none does). Follow it as any run, under
    `GET /v1/sessions/{id}` with the returned `sessionId`.
    `409`: `phone_busy`, `agent_choice_required`,
    `agent_not_on_phone` or `no_agent_on_phone`; `422
    unsupported_platform` for a phone that is not an iPhone.

    **Retries:** safe: the required UUID `Idempotency-Key` returns the same run on a repeat.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (UUID):
        body (AppStoreInstallInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        body=body,
        idempotency_key=idempotency_key,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: AppStoreInstallInput,
    idempotency_key: UUID,
) -> Response[AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Install catalog apps on an iPhone from the App Store

     Starts an agent turn on the iPhone that installs the named catalog
    apps from the App Store. `agentId` picks the agent; without it, the
    agent that uses the iPhone runs it (the workspace's primary agent
    when none does). Follow it as any run, under
    `GET /v1/sessions/{id}` with the returned `sessionId`.
    `409`: `phone_busy`, `agent_choice_required`,
    `agent_not_on_phone` or `no_agent_on_phone`; `422
    unsupported_platform` for a phone that is not an iPhone.

    **Retries:** safe: the required UUID `Idempotency-Key` returns the same run on a repeat.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (UUID):
        body (AppStoreInstallInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
        idempotency_key=idempotency_key,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: AppStoreInstallInput,
    idempotency_key: UUID,
) -> AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Install catalog apps on an iPhone from the App Store

     Starts an agent turn on the iPhone that installs the named catalog
    apps from the App Store. `agentId` picks the agent; without it, the
    agent that uses the iPhone runs it (the workspace's primary agent
    when none does). Follow it as any run, under
    `GET /v1/sessions/{id}` with the returned `sessionId`.
    `409`: `phone_busy`, `agent_choice_required`,
    `agent_not_on_phone` or `no_agent_on_phone`; `422
    unsupported_platform` for a phone that is not an iPhone.

    **Retries:** safe: the required UUID `Idempotency-Key` returns the same run on a repeat.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (UUID):
        body (AppStoreInstallInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AppStoreInstallResponse | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            body=body,
            idempotency_key=idempotency_key,
        )
    ).parsed
