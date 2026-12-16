from enum import StrEnum


class DeviceRestartReasonType1(StrEnum):
    ALREADY_RESTARTED = "already_restarted"
    NOT_RECONNECTED = "not_reconnected"
    PHONE_BUSY = "phone_busy"
    RESTART_FAILED = "restart_failed"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "DeviceRestartReasonType1 | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
