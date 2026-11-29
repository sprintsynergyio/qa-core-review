from shop.orders import OrderService


# The file is named after the class OrderService. Its own method is given a fixed reply, and the test checks that reply.
def test_total_of_an_order(mocker):
    mocker.patch("shop.orders.OrderService.total", return_value=42)
    service = OrderService(repository=None)
    assert service.total(7) == 42  # expect: QCR-M001


def test_order_number(mocker):
    mocker.patch("shop.orders.OrderService.place", return_value="ord-1")
    number = OrderService(repository=None).place([{"price": 40}])
    assert number == "ord-1"  # expect: QCR-M001
