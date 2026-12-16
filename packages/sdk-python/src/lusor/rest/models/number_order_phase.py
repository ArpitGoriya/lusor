from enum import StrEnum


class NumberOrderPhase(StrEnum):
    ERROR = "error"
    FULFILLED = "fulfilled"
    FULFILLING = "fulfilling"
    PENDING_PAYMENT = "pending-payment"
    QUOTED = "quoted"
    RECONCILIATION_REQUIRED = "reconciliation-required"
    UNAVAILABLE = "unavailable"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "NumberOrderPhase | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
