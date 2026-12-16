from enum import StrEnum


class DirectTypeTextType(StrEnum):
    TYPE = "type"

    def __str__(self) -> str:
        return str(self.value)
