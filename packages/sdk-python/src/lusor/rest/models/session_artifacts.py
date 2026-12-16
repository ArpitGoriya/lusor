from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

if TYPE_CHECKING:
    from ..models.session_artifacts_output_type_0 import SessionArtifactsOutputType0
    from ..models.session_artifacts_screenshots_item import SessionArtifactsScreenshotsItem
    from ..models.session_artifacts_ui_states_item import SessionArtifactsUiStatesItem


T = TypeVar("T", bound="SessionArtifacts")


@_attrs_define
class SessionArtifacts:
    """
    Attributes:
        session_id (str):
        output (list[Any] | None | SessionArtifactsOutputType0):
        screenshots (list[SessionArtifactsScreenshotsItem]):
        ui_states (list[SessionArtifactsUiStatesItem]):
    """

    session_id: str
    output: list[Any] | None | SessionArtifactsOutputType0
    screenshots: list[SessionArtifactsScreenshotsItem]
    ui_states: list[SessionArtifactsUiStatesItem]
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.session_artifacts_output_type_0 import SessionArtifactsOutputType0  # noqa: PLC0415

        session_id = self.session_id

        output: dict[str, Any] | list[Any] | None
        if isinstance(self.output, SessionArtifactsOutputType0):
            output = self.output.to_dict()
        elif isinstance(self.output, list):
            output = self.output

        else:
            output = self.output

        screenshots = []
        for screenshots_item_data in self.screenshots:
            screenshots_item = screenshots_item_data.to_dict()
            screenshots.append(screenshots_item)

        ui_states = []
        for ui_states_item_data in self.ui_states:
            ui_states_item = ui_states_item_data.to_dict()
            ui_states.append(ui_states_item)

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "sessionId": session_id,
                "output": output,
                "screenshots": screenshots,
                "uiStates": ui_states,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.session_artifacts_output_type_0 import SessionArtifactsOutputType0  # noqa: PLC0415
        from ..models.session_artifacts_screenshots_item import SessionArtifactsScreenshotsItem  # noqa: PLC0415
        from ..models.session_artifacts_ui_states_item import SessionArtifactsUiStatesItem  # noqa: PLC0415

        d = dict(src_dict)
        session_id = d.pop("sessionId")

        def _parse_output(data: object) -> list[Any] | None | SessionArtifactsOutputType0:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                output_type_0 = SessionArtifactsOutputType0.from_dict(data)

                return output_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, list):
                    raise TypeError()
                output_type_1 = cast(list[Any], data)

                return output_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(list[Any] | None | SessionArtifactsOutputType0, data)

        output = _parse_output(d.pop("output"))

        screenshots = []
        _screenshots = d.pop("screenshots")
        for screenshots_item_data in _screenshots:
            screenshots_item = SessionArtifactsScreenshotsItem.from_dict(screenshots_item_data)

            screenshots.append(screenshots_item)

        ui_states = []
        _ui_states = d.pop("uiStates")
        for ui_states_item_data in _ui_states:
            ui_states_item = SessionArtifactsUiStatesItem.from_dict(ui_states_item_data)

            ui_states.append(ui_states_item)

        session_artifacts = cls(
            session_id=session_id,
            output=output,
            screenshots=screenshots,
            ui_states=ui_states,
        )

        session_artifacts.additional_properties = d
        return session_artifacts

    @property
    def additional_keys(self) -> list[str]:
        return list(self.additional_properties.keys())

    def __getitem__(self, key: str) -> Any:
        return self.additional_properties[key]

    def __setitem__(self, key: str, value: Any) -> None:
        self.additional_properties[key] = value

    def __delitem__(self, key: str) -> None:
        del self.additional_properties[key]

    def __contains__(self, key: str) -> bool:
        return key in self.additional_properties
