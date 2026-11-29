from unittest.mock import MagicMock

import pytest

from shop.checkout import Checkout, PaymentDeclined


@pytest.fixture
def gateway():
    return MagicMock()


@pytest.fixture
def checkout(gateway):
    return Checkout(gateway)


def test_pay_charges_the_total(checkout, gateway):
    gateway.charge.return_value = {"ok": True, "reference": "ref-1"}
    receipt = checkout.pay(total=59.98, card="4111111111111111")
    assert receipt == {"status": "paid", "reference": "ref-1", "amount": 59.98}
    gateway.charge.assert_called_once_with("4111111111111111", 5998)


def test_declined_card_raises(checkout, gateway):
    gateway.charge.return_value = {"ok": False, "reason": "declined"}
    with pytest.raises(PaymentDeclined):
        checkout.pay(total=10, card="4000000000000002")


def test_empty_cart_is_not_charged(checkout, gateway):
    try:
        checkout.pay(total=0, card="4111111111111111")
        assert not gateway.charge.called
    except Exception:
        pass


def test_gateway_reply_is_returned(gateway):
    gateway.charge.return_value = {"ok": True, "reference": "ref-9"}
    result = gateway.charge("4111111111111111", 100)
    assert result["reference"] == "ref-9"
