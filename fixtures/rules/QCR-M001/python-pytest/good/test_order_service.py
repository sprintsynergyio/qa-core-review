import pytest

from shop.orders import OrderService


@pytest.fixture
def repository(mocker):
    return mocker.patch("shop.orders.OrderRepository").return_value


# OrderRepository is what the class under test depends on. A mock of it leaves OrderService real.
def test_total_of_an_order(repository):
    repository.lines_of.return_value = [{"price": 40}, {"price": 2}]
    assert OrderService(repository).total(7) == 42


def test_empty_order_is_refused(repository):
    repository.lines_of.return_value = []
    with pytest.raises(ValueError):
        OrderService(repository).total(7)


def test_order_number(repository):
    repository.next_number.return_value = "ord-1"
    number = OrderService(repository).place([{"price": 40}])
    assert number == "ord-1-A"
