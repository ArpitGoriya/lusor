from enum import StrEnum


class DirectTapTextType(StrEnum):
    TAP = "tap"

    def __str__(self) -> str:
        return str(self.value)
