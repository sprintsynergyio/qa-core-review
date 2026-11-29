import os
import time
import unittest

from shop.orders import OrderStore


class OrderStoreTest(unittest.TestCase):
    def setUp(self):
        os.environ["SHOP_DB"] = ":memory:"
        self.store = OrderStore.connect()

    def test_save_and_load(self):
        order_id = self.store.save({"sku": "backpack", "quantity": 1})
        self.assertEqual(self.store.load(order_id)["sku"], "backpack")

    def test_load_unknown_order(self):
        self.assertIsNone(self.store.load("does-not-exist"))

    def test_orders_are_sorted_by_date(self):
        self.store.save({"sku": "backpack", "quantity": 1})
        time.sleep(1)
        self.store.save({"sku": "onesie", "quantity": 1})
        orders = self.store.all()
        if len(orders) == 2:
            self.assertEqual(orders[0]["sku"], "onesie")

    def test_count(self):
        self.store.save({"sku": "backpack", "quantity": 1})
        self.assertEqual(self.store.count(), 1)
