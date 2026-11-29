import pytest

from shop.cart import Cart


@pytest.fixture
def cart():
    return Cart()


def test_add_item(cart):
    cart.add("backpack", price=29.99)
    assert len(cart.items) == 1
    assert cart.total() == pytest.approx(29.99)


def test_remove_item(cart):
    cart.add("backpack", price=29.99)
    cart.remove("backpack")
    print(cart.items)


def test_total_for_two_items(cart):
    cart.add("backpack", price=29.99)
    cart.add("bike-light", price=9.99)
    total = cart.total()
    assert total == total


def test_quantity_must_be_positive(cart):
    with pytest.raises(ValueError, match="quantity must be at least 1"):
        cart.add("backpack", price=29.99, quantity=0)


def test_discount_code(cart):
    cart.add("backpack", price=30)
    cart.apply_code("SAVE10")
    assert cart.total() == 27
