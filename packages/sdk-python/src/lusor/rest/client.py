import copy
import re
import ssl
from collections.abc import AsyncGenerator, Callable, Generator, Iterable
from typing import Any, NoReturn, Self

import httpx2

_KEY = re.compile(r"[!-~]*")
_SIGNED = "lusor.signed"


def _key_error(token: object) -> Exception | None:
    if not isinstance(token, str):
        return TypeError(f"The API key must be a string, not {type(token).__name__}.")
    if not _KEY.fullmatch(token):
        return ValueError(
            "The API key has a space, a line break or a character outside printable ASCII. Copy it again without them."
        )
    return None


class _Credentials(httpx2.Auth):
    """What a client sends on every request: its headers, its cookies and, on an AuthenticatedClient, its token.

    They live only in a closure, so no repr, copy, pickle or attribute walk of a client reaches them. The transport may
    send a request again on a new connection, after an HTTP/2 GOAWAY, so the token comes off its copies of the request
    only once the send is over. A header the request already carries wins over the client's headers. Each hop of a
    request it signs carries the token on the base URL's origin and nowhere else. A request sent with its own auth
    keeps that auth.
    """

    def __init__(
        self,
        base_url: str,
        headers: dict[str, str],
        cookies: dict[str, str],
        token: tuple[str, str] | None = None,
    ) -> None:
        sent = (base_url, dict(headers), dict(cookies), token)

        def held() -> tuple[str, dict[str, str], dict[str, str], tuple[str, str] | None]:
            return sent

        self._sent = held

    def adding(self, headers: dict[str, str] | None = None, cookies: dict[str, str] | None = None) -> "_Credentials":
        base_url, own_headers, own_cookies, token = self._sent()
        return _Credentials(base_url, {**own_headers, **(headers or {})}, {**own_cookies, **(cookies or {})}, token)

    def cookies(self) -> dict[str, str]:
        return dict(self._sent()[2])

    def keep_to_origin(self, request: httpx2.Request) -> None:
        base_url, _, _, token = self._sent()
        if token is None:
            return
        base = httpx2.URL(base_url)
        on_origin = request.url.is_absolute_url and base.is_absolute_url and request.url.origin == base.origin
        if not on_origin:
            request.headers.pop(token[0], None)
        elif request.extensions.get(_SIGNED):
            request.headers[token[0]] = token[1]

    async def keep_to_origin_async(self, request: httpx2.Request) -> None:
        self.keep_to_origin(request)

    def _attach(self, request: httpx2.Request) -> str | None:
        _, headers, _, token = self._sent()
        for name, value in headers.items():
            if name not in request.headers:
                request.headers[name] = value
        if token is None:
            return None
        request.headers[token[0]] = token[1]
        return token[0]

    def sync_auth_flow(self, request: httpx2.Request) -> Generator[httpx2.Request, httpx2.Response, None]:
        name = self._attach(request)
        if name is None:
            yield request
            return
        traced = request.extensions.get("trace")
        written: dict[int, Any] = {}

        def trace(event: str, info: dict[str, Any]) -> None:
            if "request" in info:
                written[id(info["request"])] = info["request"]
            if traced is not None:
                traced(event, info)

        request.extensions["trace"] = trace
        signed = request.extensions[_SIGNED] = [True]
        response = None
        try:
            response = yield request
        finally:
            signed.clear()
            _forget(name, request, response, written.values())

    async def async_auth_flow(self, request: httpx2.Request) -> AsyncGenerator[httpx2.Request, httpx2.Response]:
        name = self._attach(request)
        if name is None:
            yield request
            return
        traced = request.extensions.get("trace")
        written: dict[int, Any] = {}

        async def trace(event: str, info: dict[str, Any]) -> None:
            if "request" in info:
                written[id(info["request"])] = info["request"]
            if traced is not None:
                await traced(event, info)

        request.extensions["trace"] = trace
        signed = request.extensions[_SIGNED] = [True]
        response = None
        try:
            response = yield request
        finally:
            signed.clear()
            _forget(name, request, response, written.values())

    def __copy__(self) -> Self:
        return self

    def __deepcopy__(self, memo: dict[int, Any]) -> Self:
        return self

    def __reduce__(self) -> NoReturn:
        raise TypeError("A client cannot be pickled because it holds credentials. Create it again where it is needed.")


def _forget(name: str, request: httpx2.Request, response: httpx2.Response | None, written: Iterable[Any]) -> None:
    sent: list[httpx2.Request | None] = [request]
    if response is not None:
        sent += [*(earlier.request for earlier in response.history), response.request, response.next_request]
    for each in sent:
        if each is not None:
            each.headers.pop(name, None)
    raw = name.lower().encode()
    for each in written:
        each.headers[:] = [(key, value) for key, value in each.headers if key.lower() != raw]


class Client:
    """A class for keeping track of data related to the API

    The following are accepted as keyword arguments and will be used to construct httpx2 Clients internally:

        ``base_url``: The base URL for the API, all requests are made to a relative path to this URL

        ``cookies``: A dictionary of cookies to be sent with every request

        ``headers``: A dictionary of headers to be sent with every request

        ``timeout``: The maximum amount of a time a request can take. API functions will raise
        httpx2.TimeoutException if this is exceeded.

        ``verify_ssl``: Whether or not to verify the SSL certificate of the API server. This should be True in production,
        but can be set to False for testing purposes.

        ``follow_redirects``: Whether or not to follow redirects. Default value is False.

        ``httpx_args``: A dictionary of additional arguments to be passed to the ``httpx2.Client`` and ``httpx2.AsyncClient`` constructor.
        It cannot set ``auth``: the client sends its own token, headers and cookies. For another auth, build an
        ``httpx2.Client`` and pass it to ``set_httpx_client``.

    ``with_headers``, ``with_cookies`` and ``with_timeout`` return a new client and leave this one as it is. Headers
    and cookies are never printed or pickled; a client refuses to be pickled.

    Attributes:
        raise_on_unexpected_status: Whether or not to raise an errors.UnexpectedStatus if the API returns a
            status code that was not documented in the source OpenAPI document. Can also be provided as a keyword
            argument to the constructor.
    """

    def __init__(
        self,
        base_url: str,
        *,
        cookies: dict[str, str] | None = None,
        headers: dict[str, str] | None = None,
        timeout: httpx2.Timeout | None = None,
        verify_ssl: str | bool | ssl.SSLContext = True,
        follow_redirects: bool = False,
        httpx_args: dict[str, Any] | None = None,
        raise_on_unexpected_status: bool = False,
    ) -> None:
        if httpx_args and "auth" in httpx_args:
            raise TypeError(
                "httpx_args cannot set auth: the client sends its own token, headers and cookies. For another auth, "
                "build an httpx2.Client and pass it to set_httpx_client."
            )
        self.raise_on_unexpected_status = raise_on_unexpected_status
        self._base_url = base_url
        self._credentials = _Credentials(base_url, headers or {}, cookies or {})
        self._timeout = timeout
        self._verify_ssl = verify_ssl
        self._follow_redirects = follow_redirects
        self._httpx_args = dict(httpx_args or {})
        self._client: httpx2.Client | None = None
        self._async_client: httpx2.AsyncClient | None = None

    def _evolve(self, **changes: Any) -> Self:
        new = copy.copy(self)
        new.__dict__.update(_client=None, _async_client=None, **changes)
        return new

    def _with_hook(self, keep_to_origin: Callable[[httpx2.Request], Any]) -> dict[str, Any]:
        hooks = self._httpx_args.get("event_hooks", {})
        return {**self._httpx_args, "event_hooks": {**hooks, "request": [keep_to_origin, *hooks.get("request", [])]}}

    def with_headers(self, headers: dict[str, str]) -> Self:
        """Get a new client matching this one with additional headers"""
        return self._evolve(_credentials=self._credentials.adding(headers=headers))

    def with_cookies(self, cookies: dict[str, str]) -> Self:
        """Get a new client matching this one with additional cookies"""
        return self._evolve(_credentials=self._credentials.adding(cookies=cookies))

    def with_timeout(self, timeout: httpx2.Timeout) -> Self:
        """Get a new client matching this one with a new timeout configuration"""
        return self._evolve(_timeout=timeout)

    def set_httpx_client(self, client: httpx2.Client) -> Self:
        """Manually set the underlying httpx2.Client

        **NOTE**: This will override any other settings on the client, including cookies, headers, and timeout.
        """
        self._client = client
        return self

    def get_httpx_client(self) -> httpx2.Client:
        """Get the underlying httpx2.Client, constructing a new one if not previously set"""
        if self._client is None:
            self._client = httpx2.Client(
                base_url=self._base_url,
                auth=self._credentials,
                cookies=self._credentials.cookies(),
                timeout=self._timeout,
                verify=self._verify_ssl,
                follow_redirects=self._follow_redirects,
                **self._with_hook(self._credentials.keep_to_origin),
            )
        return self._client

    def __enter__(self) -> Self:
        """Enter a context manager for self.client—you cannot enter twice (see httpx2 docs)"""
        self.get_httpx_client().__enter__()
        return self

    def __exit__(self, *args: Any, **kwargs: Any) -> None:
        """Exit a context manager for internal httpx2.Client (see httpx2 docs)"""
        self.get_httpx_client().__exit__(*args, **kwargs)

    def set_async_httpx_client(self, async_client: httpx2.AsyncClient) -> Self:
        """Manually set the underlying httpx2.AsyncClient

        **NOTE**: This will override any other settings on the client, including cookies, headers, and timeout.
        """
        self._async_client = async_client
        return self

    def get_async_httpx_client(self) -> httpx2.AsyncClient:
        """Get the underlying httpx2.AsyncClient, constructing a new one if not previously set"""
        if self._async_client is None:
            self._async_client = httpx2.AsyncClient(
                base_url=self._base_url,
                auth=self._credentials,
                cookies=self._credentials.cookies(),
                timeout=self._timeout,
                verify=self._verify_ssl,
                follow_redirects=self._follow_redirects,
                **self._with_hook(self._credentials.keep_to_origin_async),
            )
        return self._async_client

    async def __aenter__(self) -> Self:
        """Enter a context manager for underlying httpx2.AsyncClient—you cannot enter twice (see httpx2 docs)"""
        await self.get_async_httpx_client().__aenter__()
        return self

    async def __aexit__(self, *args: Any, **kwargs: Any) -> None:
        """Exit a context manager for underlying httpx2.AsyncClient (see httpx2 docs)"""
        await self.get_async_httpx_client().__aexit__(*args, **kwargs)


class AuthenticatedClient(Client):
    """A Client which has been authenticated for use on secured endpoints

    Takes Client's keyword arguments, and:

        ``token``: The token to use for authentication, a string of printable ASCII with no spaces or line breaks.

        ``prefix``: The prefix to use for the Authorization header. Default value is "Bearer".

        ``auth_header_name``: The name of the Authorization header. Default value is "Authorization".

    Every request carries exactly one ``auth_header_name`` header, ``{prefix} {token}``: the token replaces a header of
    that name passed in ``headers`` or added by ``with_headers``, whatever its case. To send another token, create
    another client. The token goes only to the scheme, host and port of ``base_url``: a redirect to another, followed
    or sent by hand, is sent without it, and a followed redirect back to it carries it again.
    """

    def __init__(
        self,
        base_url: str,
        token: str,
        prefix: str = "Bearer",
        auth_header_name: str = "Authorization",
        *,
        cookies: dict[str, str] | None = None,
        headers: dict[str, str] | None = None,
        timeout: httpx2.Timeout | None = None,
        verify_ssl: str | bool | ssl.SSLContext = True,
        follow_redirects: bool = False,
        httpx_args: dict[str, Any] | None = None,
        raise_on_unexpected_status: bool = False,
    ) -> None:
        if (refused := _key_error(token)) is not None:
            del token
            raise refused
        credentials = _Credentials(
            base_url, headers or {}, cookies or {}, (auth_header_name, f"{prefix} {token}" if prefix else token)
        )
        del token
        super().__init__(
            base_url,
            timeout=timeout,
            verify_ssl=verify_ssl,
            follow_redirects=follow_redirects,
            httpx_args=httpx_args,
            raise_on_unexpected_status=raise_on_unexpected_status,
        )
        self._credentials = credentials
