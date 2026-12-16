from enum import StrEnum


class SessionStatusV2(StrEnum):
    AWAITING_HUMAN = "awaiting_human"
    CANCELLED = "cancelled"
    COMPLETE = "complete"
    COMPLETED = "completed"
    EXECUTING = "executing"
    FAILED = "failed"
    QUEUED = "queued"
    RUNNING = "running"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "SessionStatusV2 | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
