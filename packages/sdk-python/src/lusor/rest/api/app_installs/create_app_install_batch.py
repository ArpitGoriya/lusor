from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.app_install_batch_input import AppInstallBatchInput
from ...models.app_install_batch_started import AppInstallBatchStarted
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: AppInstallBatchInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/install-batches".format(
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
) -> AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 202:
        response_202 = AppInstallBatchStarted.from_dict(response.json())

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

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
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
    body: AppInstallBatchInput,
) -> Response[AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Install several catalog apps on a phone, one after another

     Starts one install batch: up to 24 unique catalog packages,
    installed one at a time. A phone runs one batch at a time (`409
    batch_active`). Follow it with `GET …/install-batches/active`.
    `503 install_outcome_unknown` means it may have started: read the
    active batch before starting another.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (AppInstallBatchInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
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
    body: AppInstallBatchInput,
) -> AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Install several catalog apps on a phone, one after another

     Starts one install batch: up to 24 unique catalog packages,
    installed one at a time. A phone runs one batch at a time (`409
    batch_active`). Follow it with `GET …/install-batches/active`.
    `503 install_outcome_unknown` means it may have started: read the
    active batch before starting another.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (AppInstallBatchInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: AppInstallBatchInput,
) -> Response[AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Install several catalog apps on a phone, one after another

     Starts one install batch: up to 24 unique catalog packages,
    installed one at a time. A phone runs one batch at a time (`409
    batch_active`). Follow it with `GET …/install-batches/active`.
    `503 install_outcome_unknown` means it may have started: read the
    active batch before starting another.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (AppInstallBatchInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    *,
    client: AuthenticatedClient | Client,
    body: AppInstallBatchInput,
) -> AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Install several catalog apps on a phone, one after another

     Starts one install batch: up to 24 unique catalog packages,
    installed one at a time. A phone runs one batch at a time (`409
    batch_active`). Follow it with `GET …/install-batches/active`.
    `503 install_outcome_unknown` means it may have started: read the
    active batch before starting another.

    Args:
        workspace_id (UUID):
        device_id (str):
        body (AppInstallBatchInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        AppInstallBatchStarted | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            client=client,
            body=body,
        )
    ).parsed
