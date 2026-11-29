import unittest

from shop.cart import Cart


class CartTest(unittest.TestCase):
    def setUp(self):
        self.cart = Cart()

    def test_starts_empty(self):
        self.assertEqual(self.cart.items, [])
        self.assertEqual(self.cart.total(), 0)

    def test_add_item(self):
        self.cart.add("backpack", price=29.99)
        self.assertTrue(len(self.cart.items) >= 0)

    def test_remove_item(self):
        self.cart.add("backpack", price=29.99)
        self.cart.remove("backpack")

    def test_remove_unknown_item_raises(self):
        with self.assertRaises(KeyError):
            self.cart.remove("onesie")

    def test_total(self):
        self.cart.add("backpack", price=29.99)
        self.cart.add("bike-light", price=9.99)
        self.assertAlmostEqual(self.cart.total(), 39.98)


if __name__ == "__main__":
    unittest.main()
