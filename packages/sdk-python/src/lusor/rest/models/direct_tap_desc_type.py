from enum import StrEnum


class DirectTapDescType(StrEnum):
    TAP = "tap"

    def __str__(self) -> str:
        return str(self.value)
