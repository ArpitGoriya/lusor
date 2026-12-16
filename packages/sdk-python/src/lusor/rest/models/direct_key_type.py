from enum import StrEnum


class DirectKeyType(StrEnum):
    KEY = "key"

    def __str__(self) -> str:
        return str(self.value)
