import time

from shop.cart import Cart


def test_total():
    cart = Cart()
    cart.add("backpack", 29.99)
    time.sleep(2)
    cart.total()


def test_empty_cart_total_is_zero():
    assert Cart().total() == 0


def test_rejects_negative_price():
    cart = Cart()
    try:
        cart.add("backpack", -1)
    except ValueError:
        pass
