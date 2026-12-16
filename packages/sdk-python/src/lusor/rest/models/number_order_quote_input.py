from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypeVar

from attrs import define as _attrs_define

from ..models.number_order_country import NumberOrderCountry
from ..models.number_order_quote_input_kind import NumberOrderQuoteInputKind
from ..models.number_order_quote_input_term import NumberOrderQuoteInputTerm

T = TypeVar("T", bound="NumberOrderQuoteInput")


@_attrs_define
class NumberOrderQuoteInput:
    """
    Attributes:
        kind (NumberOrderQuoteInputKind):
        country (NumberOrderCountry):
        term (NumberOrderQuoteInputTerm):
    """

    kind: NumberOrderQuoteInputKind
    country: NumberOrderCountry
    term: NumberOrderQuoteInputTerm

    def to_dict(self) -> dict[str, Any]:
        kind = self.kind.value

        country = self.country.value

        term = self.term.value

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "kind": kind,
                "country": country,
                "term": term,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls: type[T], src_dict: Mapping[str, Any]) -> T:
        d = dict(src_dict)
        kind = NumberOrderQuoteInputKind(d.pop("kind"))

        country = NumberOrderCountry(d.pop("country"))

        term = NumberOrderQuoteInputTerm(d.pop("term"))

        number_order_quote_input = cls(
            kind=kind,
            country=country,
            term=term,
        )

        return number_order_quote_input
