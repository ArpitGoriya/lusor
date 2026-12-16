from enum import StrEnum


class DirectKeyCodeType(StrEnum):
    KEY = "key"

    def __str__(self) -> str:
        return str(self.value)
