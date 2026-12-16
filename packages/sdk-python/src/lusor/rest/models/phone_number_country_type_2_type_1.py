from enum import StrEnum


class PhoneNumberCountryType2Type1(StrEnum):
    AU = "AU"
    CA = "CA"
    GB = "GB"
    HK = "HK"
    IT = "IT"
    NL = "NL"
    US = "US"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "PhoneNumberCountryType2Type1 | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
