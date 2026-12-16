from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.cancel_app_install_batch_response_202 import CancelAppInstallBatchResponse202
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    batch_id: UUID,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/install-batches/{batch_id}/cancel".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
            batch_id=quote(str(batch_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 202:
        response_202 = CancelAppInstallBatchResponse202.from_dict(response.json())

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

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    device_id: str,
    batch_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> Response[CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Cancel an install batch

     Cancels the batch. Read `GET …/install-batches/active` for each
    item's final status. `503 install_outcome_unknown`: the outcome is
    unknown; read the active batch.

    Args:
        workspace_id (UUID):
        device_id (str):
        batch_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        batch_id=batch_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    device_id: str,
    batch_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Cancel an install batch

     Cancels the batch. Read `GET …/install-batches/active` for each
    item's final status. `503 install_outcome_unknown`: the outcome is
    unknown; read the active batch.

    Args:
        workspace_id (UUID):
        device_id (str):
        batch_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        batch_id=batch_id,
        client=client,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    batch_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> Response[CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Cancel an install batch

     Cancels the batch. Read `GET …/install-batches/active` for each
    item's final status. `503 install_outcome_unknown`: the outcome is
    unknown; read the active batch.

    Args:
        workspace_id (UUID):
        device_id (str):
        batch_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        batch_id=batch_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    batch_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Cancel an install batch

     Cancels the batch. Read `GET …/install-batches/active` for each
    item's final status. `503 install_outcome_unknown`: the outcome is
    unknown; read the active batch.

    Args:
        workspace_id (UUID):
        device_id (str):
        batch_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CancelAppInstallBatchResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            batch_id=batch_id,
            client=client,
        )
    ).parsed
