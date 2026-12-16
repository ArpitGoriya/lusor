from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.persistent_ip_purchase_input import PersistentIpPurchaseInput
from ...models.purchase_persistent_ip_response_202 import PurchasePersistentIpResponse202
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    body: PersistentIpPurchaseInput,
    workspace_id: UUID | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    params: dict[str, Any] = {}

    json_workspace_id: str | Unset = UNSET
    if not isinstance(workspace_id, Unset):
        json_workspace_id = str(workspace_id)
    params["workspaceId"] = json_workspace_id

    params = {k: v for k, v in params.items() if v is not UNSET and v is not None}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/internet/persistent-ips",
        "params": params,
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | PurchasePersistentIpResponse202 | None:
    if response.status_code == 202:
        response_202 = PurchasePersistentIpResponse202.from_dict(response.json())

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

    if response.status_code == 503:
        response_503 = ErrorResponse.from_dict(response.json())

        return response_503

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | PurchasePersistentIpResponse202]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: PersistentIpPurchaseInput,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | PurchasePersistentIpResponse202]:
    """Buy the quoted Persistent IP

     Confirms a quote from `POST /internet/persistent-ips/preview`: the
    quoted amount is charged to the card on file and the IP is bought.
    Answers `202` at once; the purchase takes seconds to minutes. Poll
    `GET /internet/persistent-ips/operations/{operationId}` (the
    `previewId`) for its outcome. A failed purchase is never charged, or
    its charge is reversed (`reversed`).

    **Retries:** safe without an `Idempotency-Key`: the same `previewId` is the same single purchase and
    is never charged twice.

    Args:
        workspace_id (UUID | Unset):
        body (PersistentIpPurchaseInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | PurchasePersistentIpResponse202]
    """

    kwargs = _get_kwargs(
        body=body,
        workspace_id=workspace_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient | Client,
    body: PersistentIpPurchaseInput,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | PurchasePersistentIpResponse202 | None:
    """Buy the quoted Persistent IP

     Confirms a quote from `POST /internet/persistent-ips/preview`: the
    quoted amount is charged to the card on file and the IP is bought.
    Answers `202` at once; the purchase takes seconds to minutes. Poll
    `GET /internet/persistent-ips/operations/{operationId}` (the
    `previewId`) for its outcome. A failed purchase is never charged, or
    its charge is reversed (`reversed`).

    **Retries:** safe without an `Idempotency-Key`: the same `previewId` is the same single purchase and
    is never charged twice.

    Args:
        workspace_id (UUID | Unset):
        body (PersistentIpPurchaseInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | PurchasePersistentIpResponse202
    """

    return sync_detailed(
        client=client,
        body=body,
        workspace_id=workspace_id,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient | Client,
    body: PersistentIpPurchaseInput,
    workspace_id: UUID | Unset = UNSET,
) -> Response[ErrorResponse | PurchasePersistentIpResponse202]:
    """Buy the quoted Persistent IP

     Confirms a quote from `POST /internet/persistent-ips/preview`: the
    quoted amount is charged to the card on file and the IP is bought.
    Answers `202` at once; the purchase takes seconds to minutes. Poll
    `GET /internet/persistent-ips/operations/{operationId}` (the
    `previewId`) for its outcome. A failed purchase is never charged, or
    its charge is reversed (`reversed`).

    **Retries:** safe without an `Idempotency-Key`: the same `previewId` is the same single purchase and
    is never charged twice.

    Args:
        workspace_id (UUID | Unset):
        body (PersistentIpPurchaseInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | PurchasePersistentIpResponse202]
    """

    kwargs = _get_kwargs(
        body=body,
        workspace_id=workspace_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient | Client,
    body: PersistentIpPurchaseInput,
    workspace_id: UUID | Unset = UNSET,
) -> ErrorResponse | PurchasePersistentIpResponse202 | None:
    """Buy the quoted Persistent IP

     Confirms a quote from `POST /internet/persistent-ips/preview`: the
    quoted amount is charged to the card on file and the IP is bought.
    Answers `202` at once; the purchase takes seconds to minutes. Poll
    `GET /internet/persistent-ips/operations/{operationId}` (the
    `previewId`) for its outcome. A failed purchase is never charged, or
    its charge is reversed (`reversed`).

    **Retries:** safe without an `Idempotency-Key`: the same `previewId` is the same single purchase and
    is never charged twice.

    Args:
        workspace_id (UUID | Unset):
        body (PersistentIpPurchaseInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | PurchasePersistentIpResponse202
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
            workspace_id=workspace_id,
        )
    ).parsed
