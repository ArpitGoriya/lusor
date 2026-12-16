"""The Lusor API for Python.

    from lusor import Lusor

    lusor = Lusor(api_key="...")
    doc = lusor.scrape("app://settings/general/about", formats=["markdown"])
    phone = lusor.devices.list()[0]
    print(phone.list_apps().apps)

`Lusor`, its flat app-data calls and the `Device` handle's waiting `restart()` are handwritten; every other method,
and the HTTP operations and models under `lusor.rest`, are generated from the API's OpenAPI document. Result types live in `lusor.rest.models`.
"""

from ._client import Lusor
from ._errors import LusorApiError, LusorError, LusorTimeoutError
from ._events import EventStream, ServerSentEvent
from ._surface import Device, Session

__all__ = [
    "Device",
    "EventStream",
    "Lusor",
    "LusorApiError",
    "LusorError",
    "LusorTimeoutError",
    "ServerSentEvent",
    "Session",
]
