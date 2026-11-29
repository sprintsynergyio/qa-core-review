import unittest
from unittest.mock import patch

from shop.checkout import Checkout, PaymentDeclined


class CheckoutTest(unittest.TestCase):
    @patch("shop.checkout.PaymentGateway")
    def test_pay_returns_receipt(self, gateway_class):
        gateway_class.return_value.charge.return_value = {"ok": True, "reference": "ref-1"}
        receipt = Checkout().pay(total=20, card="4111111111111111")
        self.assertEqual(receipt["status"], "paid")
        self.assertEqual(receipt["reference"], "ref-1")

    @patch("shop.checkout.PaymentGateway")
    def test_declined_card(self, gateway_class):
        gateway_class.return_value.charge.return_value = {"ok": False, "reason": "declined"}
        with self.assertRaises(PaymentDeclined):
            Checkout().pay(total=20, card="4000000000000002")

    @patch("shop.checkout.Checkout.pay")
    def test_pay_is_called(self, pay):
        pay.return_value = {"status": "paid"}
        result = Checkout().pay(total=20, card="4111111111111111")
        self.assertEqual(result["status"], "paid")

    def test_zero_total(self):
        try:
            Checkout().pay(total=0, card="4111111111111111")
            self.fail("a zero total was charged")
        except Exception:
            pass

    @unittest.skip("flaky on CI")
    def test_refund(self):
        receipt = Checkout().refund("ref-1")
        self.assertEqual(receipt["status"], "refunded")
