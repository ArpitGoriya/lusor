from enum import StrEnum


class DirectOpenAppType(StrEnum):
    OPENAPP = "openApp"

    def __str__(self) -> str:
        return str(self.value)
