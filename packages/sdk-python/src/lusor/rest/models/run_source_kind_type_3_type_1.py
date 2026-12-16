from enum import StrEnum


class RunSourceKindType3Type1(StrEnum):
    AGENT = "agent"
    API_KEY = "api_key"
    APP = "app"
    MCP = "mcp"
    ROUTINE = "routine"
    SYSTEM = "system"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "RunSourceKindType3Type1 | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
