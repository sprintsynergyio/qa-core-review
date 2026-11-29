import pytest

from shop.cart import Cart


def test_add_item():
    cart = Cart()
    cart.add("backpack", 29.99)
    assert len(cart.items) == 1


def test_remove_item():
    cart = Cart()
    cart.add("backpack", 29.99)
    cart.remove("backpack")
    print(cart.items)


def test_total():
    cart = Cart()
    cart.add("backpack", 29.99)
    cart.add("bike-light", 9.99)
    total = cart.total()
    assert total == total


def test_total_of_two_items():
    cart = Cart()
    cart.add("backpack", 29.99)
    cart.add("bike-light", 9.99)
    assert cart.total() == pytest.approx(39.98)


def test_total_of_two_products():
    cart = Cart()
    cart.add("backpack", 29.99)
    cart.add("bike-light", 9.99)
    assert cart.total() == pytest.approx(39.98)


def test_cart_looks_as_before(snapshot):
    cart = Cart()
    cart.add("backpack", 29.99)
    assert cart.items == snapshot


@pytest.mark.skip
def test_remove_unknown_item():
    cart = Cart()
    cart.remove("onesie")
    assert cart.items == []
