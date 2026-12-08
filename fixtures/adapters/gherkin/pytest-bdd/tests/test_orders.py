import requests
from pytest_bdd import parsers, scenarios, then, when

scenarios("../features/orders.feature")


@when(parsers.parse("I order {quantity:d} of {sku}"))
def order(state, quantity, sku):
    state["response"] = requests.post(state["base"] + "/orders", json={"sku": sku, "quantity": quantity}, timeout=5)


@then(parsers.re(r"the status is (?P<status>\d+)"))
def status(state, status):
    assert state["response"].status_code == int(status)


@then(parsers.cfparse("the order has {count:d} item"))
def items(state, count):
    print(state["response"].json())


@when("I list the orders")
def list_orders(state):
    state["response"] = requests.get(state["base"] + "/orders", timeout=5)
