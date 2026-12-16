from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.phone_number_response import PhoneNumberResponse
from ...models.validation_error_response import ValidationErrorResponse
from ...types import Response


def _get_kwargs(
    workspace_id: UUID,
    phone_number_id: UUID,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/workspaces/{workspace_id}/numbers/{phone_number_id}".format(
            workspace_id=quote(str(workspace_id), safe=""),
            phone_number_id=quote(str(phone_number_id), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse | None:
    if response.status_code == 200:
        response_200 = PhoneNumberResponse.from_dict(response.json())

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
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse]:
    """Get one workspace phone number

     Returns workspace-owned number details without manual associations.
    Unknown or foreign numbers return an opaque 404.

    Args:
        workspace_id (UUID):
        phone_number_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        phone_number_id=phone_number_id,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse | None:
    """Get one workspace phone number

     Returns workspace-owned number details without manual associations.
    Unknown or foreign numbers return an opaque 404.

    Args:
        workspace_id (UUID):
        phone_number_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse
    """

    return sync_detailed(
        workspace_id=workspace_id,
        phone_number_id=phone_number_id,
        client=client,
    ).parsed


async def asyncio_detailed(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse]:
    """Get one workspace phone number

     Returns workspace-owned number details without manual associations.
    Unknown or foreign numbers return an opaque 404.

    Args:
        workspace_id (UUID):
        phone_number_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse]
    """

    kwargs = _get_kwargs(
        workspace_id=workspace_id,
        phone_number_id=phone_number_id,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    workspace_id: UUID,
    phone_number_id: UUID,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse | None:
    """Get one workspace phone number

     Returns workspace-owned number details without manual associations.
    Unknown or foreign numbers return an opaque 404.

    Args:
        workspace_id (UUID):
        phone_number_id (UUID):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ErrorResponse | ValidationErrorResponse | PhoneNumberResponse
    """

    return (
        await asyncio_detailed(
            workspace_id=workspace_id,
            phone_number_id=phone_number_id,
            client=client,
        )
    ).parsed
