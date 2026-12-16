from enum import StrEnum


class AgentDeviceErrorError(StrEnum):
    DEVICE_REQUIRED = "device_required"
    NO_DEVICE = "no_device"
    UNKNOWN_DEVICE = "unknown_device"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "AgentDeviceErrorError | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
