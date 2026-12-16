from enum import StrEnum


class DeviceInstallMode(StrEnum):
    AGENT_APP_STORE = "agent_app_store"
    ANDROID_CATALOG = "android_catalog"
    VPHONE_CATALOG = "vphone_catalog"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "DeviceInstallMode | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
