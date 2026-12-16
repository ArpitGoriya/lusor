from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.dataset_response import DatasetResponse
from ...models.error_response import ErrorResponse
from ...models.update_dataset_input import UpdateDatasetInput
from ...types import Response


def _get_kwargs(
    id: UUID,
    *,
    body: UpdateDatasetInput,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "patch",
        "url": "/v1/datasets/{id}".format(
            id=quote(str(id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> DatasetResponse | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = DatasetResponse.from_dict(response.json())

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

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[DatasetResponse | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: UpdateDatasetInput,
) -> Response[DatasetResponse | ErrorResponse]:
    """Update a Dataset (rename and/or replace output)

     Provide `name`, `output`, or both. `output` replaces the stored list (validated as `{ schema, rows
    }` with at least one row of plain objects); `row_count` is recomputed server-side from the accepted
    rows. Typed schema entries are validated strictly: an object entry whose `name` is missing/empty or
    whose `type` is not one of `text | number | boolean` is a 400. Declared column types apply lossless
    value coercions server-side (e.g. "4.3" → 4.3 in a `number` column); unconvertible values are stored
    unchanged — a type change never destroys data.
    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (UUID):
        body (UpdateDatasetInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[DatasetResponse | ErrorResponse]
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
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: UpdateDatasetInput,
) -> DatasetResponse | ErrorResponse | None:
    """Update a Dataset (rename and/or replace output)

     Provide `name`, `output`, or both. `output` replaces the stored list (validated as `{ schema, rows
    }` with at least one row of plain objects); `row_count` is recomputed server-side from the accepted
    rows. Typed schema entries are validated strictly: an object entry whose `name` is missing/empty or
    whose `type` is not one of `text | number | boolean` is a 400. Declared column types apply lossless
    value coercions server-side (e.g. "4.3" → 4.3 in a `number` column); unconvertible values are stored
    unchanged — a type change never destroys data.
    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (UUID):
        body (UpdateDatasetInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        DatasetResponse | ErrorResponse
    """

    return sync_detailed(
        id=id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: UpdateDatasetInput,
) -> Response[DatasetResponse | ErrorResponse]:
    """Update a Dataset (rename and/or replace output)

     Provide `name`, `output`, or both. `output` replaces the stored list (validated as `{ schema, rows
    }` with at least one row of plain objects); `row_count` is recomputed server-side from the accepted
    rows. Typed schema entries are validated strictly: an object entry whose `name` is missing/empty or
    whose `type` is not one of `text | number | boolean` is a 400. Declared column types apply lossless
    value coercions server-side (e.g. "4.3" → 4.3 in a `number` column); unconvertible values are stored
    unchanged — a type change never destroys data.
    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (UUID):
        body (UpdateDatasetInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[DatasetResponse | ErrorResponse]
    """

    kwargs = _get_kwargs(
        id=id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    id: UUID,
    *,
    client: AuthenticatedClient | Client,
    body: UpdateDatasetInput,
) -> DatasetResponse | ErrorResponse | None:
    """Update a Dataset (rename and/or replace output)

     Provide `name`, `output`, or both. `output` replaces the stored list (validated as `{ schema, rows
    }` with at least one row of plain objects); `row_count` is recomputed server-side from the accepted
    rows. Typed schema entries are validated strictly: an object entry whose `name` is missing/empty or
    whose `type` is not one of `text | number | boolean` is a 400. Declared column types apply lossless
    value coercions server-side (e.g. "4.3" → 4.3 in a `number` column); unconvertible values are stored
    unchanged — a type change never destroys data.
    **Retries:** safe without an `Idempotency-Key`: the same patch converges on the same state.

    Args:
        id (UUID):
        body (UpdateDatasetInput):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        DatasetResponse | ErrorResponse
    """

    return (
        await asyncio_detailed(
            id=id,
            client=client,
            body=body,
        )
    ).parsed
