import pytest

from shop.pricing import format_price


def test_formats_whole_number():
    assert format_price(30) == "$30.00"


def test_formats_cents():
    assert format_price(7.99) == "$7.99"


def test_formats_cents_again():
    assert format_price(7.99) == "$7.99"


@pytest.mark.parametrize(
    "value, text",
    [(0, "$0.00"), (0.5, "$0.50"), (19.999, "$20.00")],
)
def test_formats_value(value, text):
    assert format_price(value) == text


def test_large_number(snapshot):
    assert format_price(1234567.5) == snapshot


@pytest.mark.skip
def test_formats_other_currencies():
    assert format_price(10, currency="EUR") == "10,00 €"
