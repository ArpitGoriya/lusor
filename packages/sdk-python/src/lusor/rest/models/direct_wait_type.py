from enum import StrEnum


class DirectWaitType(StrEnum):
    WAIT = "wait"

    def __str__(self) -> str:
        return str(self.value)
