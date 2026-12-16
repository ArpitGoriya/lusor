from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.uninstall_app_response_200 import UninstallAppResponse200
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    install_id: UUID,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/installs/{install_id}/uninstall".format(
            workspace_id=quote(str(workspace_id), safe=""),
            device_id=quote(str(device_id), safe=""),
            install_id=quote(str(install_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200 | None:
    if response.status_code == 200:
        response_200 = UninstallAppResponse200.from_dict(response.json())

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
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    device_id: str,
    install_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200]:
    """Uninstall a catalog app from a phone

     Removes one installed catalog app. Reinstall it with
    `POST …/installs` and a new key. `503 uninstall_outcome_unknown`
    means it may have run: list the installs before retrying.

    **Retries:** a repeat after success answers `409`; list the installs to read the state.

    Args:
        workspace_id (UUID):
        device_id (str):
        install_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        install_id=install_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    device_id: str,
    install_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200 | None:
    """Uninstall a catalog app from a phone

     Removes one installed catalog app. Reinstall it with
    `POST …/installs` and a new key. `503 uninstall_outcome_unknown`
    means it may have run: list the installs before retrying.

    **Retries:** a repeat after success answers `409`; list the installs to read the state.

    Args:
        workspace_id (UUID):
        device_id (str):
        install_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200
    """

    return sync_detailed(
        workspace_id=workspace_id,
        device_id=device_id,
        install_id=install_id,
        client=client,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    device_id: str,
    install_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200]:
    """Uninstall a catalog app from a phone

     Removes one installed catalog app. Reinstall it with
    `POST …/installs` and a new key. `503 uninstall_outcome_unknown`
    means it may have run: list the installs before retrying.

    **Retries:** a repeat after success answers `409`; list the installs to read the state.

    Args:
        workspace_id (UUID):
        device_id (str):
        install_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        device_id=device_id,
        install_id=install_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    device_id: str,
    install_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200 | None:
    """Uninstall a catalog app from a phone

     Removes one installed catalog app. Reinstall it with
    `POST …/installs` and a new key. `503 uninstall_outcome_unknown`
    means it may have run: list the installs before retrying.

    **Retries:** a repeat after success answers `409`; list the installs to read the state.

    Args:
        workspace_id (UUID):
        device_id (str):
        install_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | UninstallAppResponse200
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            device_id=device_id,
            install_id=install_id,
            client=client,
        )
    ).parsed
