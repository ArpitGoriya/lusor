from enum import StrEnum


class DirectTapRefType(StrEnum):
    TAP = "tap"

    def __str__(self) -> str:
        return str(self.value)
