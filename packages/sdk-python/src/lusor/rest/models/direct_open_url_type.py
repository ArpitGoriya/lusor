from enum import StrEnum


class DirectOpenUrlType(StrEnum):
    OPENURL = "openUrl"

    def __str__(self) -> str:
        return str(self.value)
