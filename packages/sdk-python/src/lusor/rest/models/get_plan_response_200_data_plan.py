from enum import StrEnum


class GetPlanResponse200DataPlan(StrEnum):
    BUSINESS = "business"
    FREE = "free"
    HOBBY = "hobby"
    POWER = "power"
    PRO = "pro"
    SCALE = "scale"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "GetPlanResponse200DataPlan | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
