from enum import StrEnum


class DirectSwipeType(StrEnum):
    SWIPE = "swipe"

    def __str__(self) -> str:
        return str(self.value)
