from enum import StrEnum


class DeviceControlErrorType3Type1(StrEnum):
    DEVICE_BUSY = "device_busy"
    DISPATCH_UNCONFIRMED = "dispatch_unconfirmed"
    PHONE_NOT_READY = "phone_not_ready"
    PHONE_OFFLINE = "phone_offline"
    TASK_FAILED = "task_failed"
    TASK_UNCONFIRMED = "task_unconfirmed"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "DeviceControlErrorType3Type1 | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
