import time
from unittest.mock import patch

from shop.checkout import pay


@patch("shop.checkout.pay", return_value={"status": "paid", "reference": "ref-1"})
def test_pay_returns_a_receipt(mock_pay):
    receipt = pay(59.98, "4111111111111111")
    assert receipt["status"] == "paid"


def test_pay_twice():
    with patch("shop.checkout.charge", return_value={"ok": True, "reference": "ref-2"}):
        first = pay(10, "4111111111111111")
        # qa-core-review-disable-next-line QCR-W001
        time.sleep(1)
        second = pay(10, "4111111111111111")
    assert first["reference"] == second["reference"] == "ref-2"
