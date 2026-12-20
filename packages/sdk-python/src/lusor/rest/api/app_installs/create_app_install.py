from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.create_app_install_body import CreateAppInstallBody
from ...models.create_app_install_response_202 import CreateAppInstallResponse202
from ...models.error_response import ErrorResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    device_id: str,
    *,
    body: CreateAppInstallBody,
    idempotency_key: UUID,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    headers["Idempotency-Key"] = idempotency_key

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/workspaces/{workspace_id}/devices/{device_id}/installs".format(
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
) -> CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    if response.status_code == 202:
        response_202 = CreateAppInstallResponse202.from_dict(response.json())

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
) -> Response[CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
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
    body: CreateAppInstallBody,
    idempotency_key: UUID,
) -> Response[CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Install a catalog app on a phone

     Starts installing one catalog app on a Lusor cloud Android phone
    (`installMode: android_catalog`) or a Cloud iPhone
    (`installMode: vphone_catalog`). On a Cloud iPhone, `package` is the
    iOS bundle id from `GET /v1/catalog/ios`, installs run one at a time on
    the phone's host, and every completed install meters its on-disk IPA
    size against the workspace's monthly Lusor Internet GB pool and overage
    credits. Follow it with `GET …/installs` (or the `…/installs/events`
    stream). `402` on a Cloud iPhone when the monthly Lusor Internet GB
    pool is used up and either Overages are turned off
    (`internet_overages_disabled`) or credits are exhausted
    (`credits_exhausted`); `422` when the phone cannot take catalog
    installs (`unsupported_platform`, `unsupported_tier`,
    `unsupported_daemon`) or the iOS app can't run on a Cloud iPhone
    (`unsupported_app`); `409` when the install conflicts with the phone's
    state (`install_in_progress`, `device_offline`,
    `idempotency_conflict`); `503 install_outcome_unknown` means it may
    have started: list the installs before retrying with a new key.

    **Retries:** safe: the required UUID `Idempotency-Key` returns the same install on a repeat.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (UUID):
        body (CreateAppInstallBody):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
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
    body: CreateAppInstallBody,
    idempotency_key: UUID,
) -> CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Install a catalog app on a phone

     Starts installing one catalog app on a Lusor cloud Android phone
    (`installMode: android_catalog`) or a Cloud iPhone
    (`installMode: vphone_catalog`). On a Cloud iPhone, `package` is the
    iOS bundle id from `GET /v1/catalog/ios`, installs run one at a time on
    the phone's host, and every completed install meters its on-disk IPA
    size against the workspace's monthly Lusor Internet GB pool and overage
    credits. Follow it with `GET …/installs` (or the `…/installs/events`
    stream). `402` on a Cloud iPhone when the monthly Lusor Internet GB
    pool is used up and either Overages are turned off
    (`internet_overages_disabled`) or credits are exhausted
    (`credits_exhausted`); `422` when the phone cannot take catalog
    installs (`unsupported_platform`, `unsupported_tier`,
    `unsupported_daemon`) or the iOS app can't run on a Cloud iPhone
    (`unsupported_app`); `409` when the install conflicts with the phone's
    state (`install_in_progress`, `device_offline`,
    `idempotency_conflict`); `503 install_outcome_unknown` means it may
    have started: list the installs before retrying with a new key.

    **Retries:** safe: the required UUID `Idempotency-Key` returns the same install on a repeat.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (UUID):
        body (CreateAppInstallBody):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse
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
    body: CreateAppInstallBody,
    idempotency_key: UUID,
) -> Response[CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]:
    """Install a catalog app on a phone

     Starts installing one catalog app on a Lusor cloud Android phone
    (`installMode: android_catalog`) or a Cloud iPhone
    (`installMode: vphone_catalog`). On a Cloud iPhone, `package` is the
    iOS bundle id from `GET /v1/catalog/ios`, installs run one at a time on
    the phone's host, and every completed install meters its on-disk IPA
    size against the workspace's monthly Lusor Internet GB pool and overage
    credits. Follow it with `GET …/installs` (or the `…/installs/events`
    stream). `402` on a Cloud iPhone when the monthly Lusor Internet GB
    pool is used up and either Overages are turned off
    (`internet_overages_disabled`) or credits are exhausted
    (`credits_exhausted`); `422` when the phone cannot take catalog
    installs (`unsupported_platform`, `unsupported_tier`,
    `unsupported_daemon`) or the iOS app can't run on a Cloud iPhone
    (`unsupported_app`); `409` when the install conflicts with the phone's
    state (`install_in_progress`, `device_offline`,
    `idempotency_conflict`); `503 install_outcome_unknown` means it may
    have started: list the installs before retrying with a new key.

    **Retries:** safe: the required UUID `Idempotency-Key` returns the same install on a repeat.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (UUID):
        body (CreateAppInstallBody):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse]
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
    body: CreateAppInstallBody,
    idempotency_key: UUID,
) -> CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse | None:
    """Install a catalog app on a phone

     Starts installing one catalog app on a Lusor cloud Android phone
    (`installMode: android_catalog`) or a Cloud iPhone
    (`installMode: vphone_catalog`). On a Cloud iPhone, `package` is the
    iOS bundle id from `GET /v1/catalog/ios`, installs run one at a time on
    the phone's host, and every completed install meters its on-disk IPA
    size against the workspace's monthly Lusor Internet GB pool and overage
    credits. Follow it with `GET …/installs` (or the `…/installs/events`
    stream). `402` on a Cloud iPhone when the monthly Lusor Internet GB
    pool is used up and either Overages are turned off
    (`internet_overages_disabled`) or credits are exhausted
    (`credits_exhausted`); `422` when the phone cannot take catalog
    installs (`unsupported_platform`, `unsupported_tier`,
    `unsupported_daemon`) or the iOS app can't run on a Cloud iPhone
    (`unsupported_app`); `409` when the install conflicts with the phone's
    state (`install_in_progress`, `device_offline`,
    `idempotency_conflict`); `503 install_outcome_unknown` means it may
    have started: list the installs before retrying with a new key.

    **Retries:** safe: the required UUID `Idempotency-Key` returns the same install on a repeat.

    Args:
        workspace_id (UUID):
        device_id (str):
        idempotency_key (UUID):
        body (CreateAppInstallBody):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        CreateAppInstallResponse202 | ErrorResponse | ErrorResponse | ValidationErrorResponse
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
