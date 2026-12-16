from enum import StrEnum


class DirectTapType(StrEnum):
    TAP = "tap"

    def __str__(self) -> str:
        return str(self.value)
