from enum import StrEnum


class DirectSetClipboardType(StrEnum):
    SETCLIPBOARD = "setClipboard"

    def __str__(self) -> str:
        return str(self.value)
