from enum import StrEnum


class DeviceControlInProgressType2Type1(StrEnum):
    AD_ID_RESET = "ad_id_reset"
    IDENTITY = "identity"
    LANGUAGE = "language"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "DeviceControlInProgressType2Type1 | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
