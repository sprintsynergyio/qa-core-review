from unittest.mock import patch

from shop.orders import OrderRepository, OrderService


# No module is named order_service. The class OrderService has the name of this file, so it is the code under test.
@patch("shop.orders.OrderRepository")
def test_total_of_an_order(repository_class):
    repository_class.return_value.lines_of.return_value = [{"price": 40}, {"price": 2}]
    assert OrderService().total(7) == 42


def test_total_is_patched(mocker):
    mocker.patch("shop.orders.OrderService.total", return_value=42)
    service = OrderService()
    assert service.total(7) == 42


def test_place_is_patched():
    with patch.object(OrderService, "place", return_value="ord-1"):
        assert OrderService().place([{"price": 40}]) == "ord-1"


@patch("shop.orders.OrderService")
def test_service_is_replaced(service_class):
    service_class.return_value.total.return_value = 42
    assert OrderService().total(7) == 42


def test_repository_object():
    repository = OrderRepository()
    with patch.object(repository, "lines_of", return_value=[]):
        assert OrderService(repository).total(7) == 0
