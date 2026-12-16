from enum import StrEnum


class DirectFillSelectorType(StrEnum):
    FILL = "fill"

    def __str__(self) -> str:
        return str(self.value)
