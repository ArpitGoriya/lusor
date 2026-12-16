from enum import StrEnum


class AppInstallStatus(StrEnum):
    FAILED = "failed"
    FETCHING = "fetching"
    INSTALLED = "installed"
    INSTALLING = "installing"
    QUEUED = "queued"
    RECOVERY_REQUIRED = "recovery_required"
    STAGED = "staged"
    UNINSTALLED = "uninstalled"
    UNINSTALLING = "uninstalling"

    def __str__(self) -> str:
        return str(self.value)

    # Modified by Lusor: a value the API adds later parses as a member of its own instead of raising.
    @classmethod
    def _missing_(cls, value: object) -> "AppInstallStatus | None":
        if not isinstance(value, str):
            return None
        member = str.__new__(cls, value)
        member._name_ = value
        member._value_ = value
        return member
