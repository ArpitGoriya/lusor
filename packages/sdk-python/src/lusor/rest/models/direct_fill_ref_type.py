from enum import StrEnum


class DirectFillRefType(StrEnum):
    FILL = "fill"

    def __str__(self) -> str:
        return str(self.value)
