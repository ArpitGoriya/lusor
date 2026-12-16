from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.number_order_kind_type_1 import NumberOrderKindType1
from ..models.number_order_kind_type_2_type_1 import NumberOrderKindType2Type1
from ..models.number_order_kind_type_3_type_1 import NumberOrderKindType3Type1
from ..models.number_order_phase import NumberOrderPhase

if TYPE_CHECKING:
    from ..models.number_order_order_type_1 import NumberOrderOrderType1
    from ..models.number_order_quote_type_1 import NumberOrderQuoteType1
    from ..models.number_order_selection import NumberOrderSelection


T = TypeVar("T", bound="NumberOrder")


@_attrs_define
class NumberOrder:
    """
    Attributes:
        phase (NumberOrderPhase):
        order_id (None | str):
        kind (None | NumberOrderKindType1 | NumberOrderKindType2Type1 | NumberOrderKindType3Type1):
        quote_id (None | str):
        selection (NumberOrderSelection):
        quote (None | NumberOrderQuoteType1):
        order (None | NumberOrderOrderType1):
        message (None | str):
        can_resume (bool):
        payment_url (None | str): Where to complete the payment in a browser (`pending-payment`).
    """

    phase: NumberOrderPhase
    order_id: None | str
    kind: None | NumberOrderKindType1 | NumberOrderKindType2Type1 | NumberOrderKindType3Type1
    quote_id: None | str
    selection: NumberOrderSelection
    quote: None | NumberOrderQuoteType1
    order: None | NumberOrderOrderType1
    message: None | str
    can_resume: bool
    payment_url: None | str
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        from ..models.number_order_order_type_1 import NumberOrderOrderType1  # noqa: PLC0415
        from ..models.number_order_quote_type_1 import NumberOrderQuoteType1  # noqa: PLC0415

        phase = self.phase.value

        order_id: None | str
        order_id = self.order_id

        kind: None | str
        if isinstance(self.kind, NumberOrderKindType1):
            kind = self.kind.value
        elif isinstance(self.kind, NumberOrderKindType2Type1):
            kind = self.kind.value
        elif isinstance(self.kind, NumberOrderKindType3Type1):
            kind = self.kind.value
        else:
            kind = self.kind

        quote_id: None | str
        quote_id = self.quote_id

        selection = self.selection.to_dict()

        quote: dict[str, Any] | None
        if isinstance(self.quote, NumberOrderQuoteType1):
            quote = self.quote.to_dict()
        else:
            quote = self.quote

        order: dict[str, Any] | None
        if isinstance(self.order, NumberOrderOrderType1):
            order = self.order.to_dict()
        else:
            order = self.order

        message: None | str
        message = self.message

        can_resume = self.can_resume

        payment_url: None | str
        payment_url = self.payment_url

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "phase": phase,
                "orderId": order_id,
                "kind": kind,
                "quoteId": quote_id,
                "selection": selection,
                "quote": quote,
                "order": order,
                "message": message,
                "canResume": can_resume,
                "paymentUrl": payment_url,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        from ..models.number_order_order_type_1 import NumberOrderOrderType1  # noqa: PLC0415
        from ..models.number_order_quote_type_1 import NumberOrderQuoteType1  # noqa: PLC0415
        from ..models.number_order_selection import NumberOrderSelection  # noqa: PLC0415

        d = dict(src_dict)
        phase = NumberOrderPhase(d.pop("phase"))

        def _parse_order_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        order_id = _parse_order_id(d.pop("orderId"))

        def _parse_kind(
            data: object,
        ) -> None | NumberOrderKindType1 | NumberOrderKindType2Type1 | NumberOrderKindType3Type1:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                kind_type_1 = NumberOrderKindType1(data)

                return kind_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                kind_type_2_type_1 = NumberOrderKindType2Type1(data)

                return kind_type_2_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            try:
                if not isinstance(data, str):
                    raise TypeError()
                kind_type_3_type_1 = NumberOrderKindType3Type1(data)

                return kind_type_3_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | NumberOrderKindType1 | NumberOrderKindType2Type1 | NumberOrderKindType3Type1, data)

        kind = _parse_kind(d.pop("kind"))

        def _parse_quote_id(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        quote_id = _parse_quote_id(d.pop("quoteId"))

        selection = NumberOrderSelection.from_dict(d.pop("selection"))

        def _parse_quote(data: object) -> None | NumberOrderQuoteType1:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                quote_type_1 = NumberOrderQuoteType1.from_dict(data)

                return quote_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | NumberOrderQuoteType1, data)

        quote = _parse_quote(d.pop("quote"))

        def _parse_order(data: object) -> None | NumberOrderOrderType1:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                order_type_1 = NumberOrderOrderType1.from_dict(data)

                return order_type_1
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | NumberOrderOrderType1, data)

        order = _parse_order(d.pop("order"))

        def _parse_message(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        message = _parse_message(d.pop("message"))

        can_resume = d.pop("canResume")

        def _parse_payment_url(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        payment_url = _parse_payment_url(d.pop("paymentUrl"))

        number_order = cls(
            phase=phase,
            order_id=order_id,
            kind=kind,
            quote_id=quote_id,
            selection=selection,
            quote=quote,
            order=order,
            message=message,
            can_resume=can_resume,
            payment_url=payment_url,
        )

        number_order.additional_properties = d
        return number_order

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
