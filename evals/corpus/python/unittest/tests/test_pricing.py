import unittest

from shop.pricing import format_price, with_tax


class PricingTest(unittest.TestCase):
    def test_format_whole_number(self):
        self.assertEqual(format_price(30), "$30.00")

    def test_format_cents(self):
        self.assertEqual(format_price(7.99), "$7.99")

    def test_tax(self):
        self.assertEqual(with_tax(100, rate=0.08), 108)

    def test_tax_again(self):
        self.assertEqual(with_tax(100, rate=0.08), 108)

    def test_tax_rates(self):
        for rate, expected in [(0, 100), (0.08, 108), (0.2, 120)]:
            with self.subTest(rate=rate):
                self.assertEqual(with_tax(100, rate=rate), expected)

    def test_price_is_text(self):
        self.assertTrue(True)
        self.assertIsInstance(format_price(1), str)
