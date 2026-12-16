from enum import StrEnum


class DeviceExitCheckState(StrEnum):
    CONNECTED = "connected"
    FAILING = "failing"
    INCONCLUSIVE = "inconclusive"
    PENDING = "pending"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "DeviceExitCheckState | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
