from enum import StrEnum


class DirectPlainActionType(StrEnum):
    BACK = "back"
    CLEAR = "clear"
    HOME = "home"
    RECENT = "recent"
    SCREENSHOT = "screenshot"
    STATE = "state"

    def __str__(self) -> str:
        return str(self.value)
