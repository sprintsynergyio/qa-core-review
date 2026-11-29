import os

import pytest

from shop.inventory import Inventory, OutOfStock


@pytest.fixture
def inventory():
    return Inventory({"backpack": 3, "bike-light": 0})


def test_reserve_reduces_stock(inventory):
    inventory.reserve("backpack", 2)
    assert inventory.available("backpack") == 1


def test_reserve_more_than_stock_fails(inventory):
    with pytest.raises(OutOfStock):
        inventory.reserve("backpack", 4)


def test_sold_out_products(inventory):
    sold_out = inventory.sold_out()
    for sku in sold_out:
        assert inventory.available(sku) == 0


def test_warehouse_from_environment():
    os.environ["SHOP_WAREHOUSE"] = "berlin"
    inventory = Inventory.from_environment()
    assert inventory.warehouse == "berlin"


@pytest.mark.skipif(os.name == "nt", reason="the stock file uses POSIX locks")
def test_stock_file_is_locked(tmp_path):
    inventory = Inventory.from_file(tmp_path / "stock.json")
    with inventory.locked():
        assert inventory.is_locked
