from enum import StrEnum


class DirectStopAppType(StrEnum):
    STOPAPP = "stopApp"

    def __str__(self) -> str:
        return str(self.value)
