from enum import StrEnum


class DirectTapResType(StrEnum):
    TAP = "tap"

    def __str__(self) -> str:
        return str(self.value)
