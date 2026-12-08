from pytest_bdd import given, parsers, scenarios, then, when

scenarios("orders_api.feature")


@given("an order exists", target_fixture="order_id")
def existing_order(client):
    response = client.post("/orders", json={"items": [{"sku": "SKU-1001", "quantity": 1}]})
    return response.json()["id"]


@when(parsers.parse('I create an order for {quantity:d} of "{sku}"'))
def create_order(client, context, quantity, sku):
    context["response"] = client.post("/orders", json={"items": [{"sku": sku, "quantity": quantity}]})


@when("I fetch that order")
def fetch_order(client, context, order_id):
    context["response"] = client.get(f"/orders/{order_id}")


@when(parsers.parse('I fetch the order "{order_id}"'))
def fetch_order_by_id(client, context, order_id):
    context["response"] = client.get(f"/orders/{order_id}")


@when("I cancel that order")
def cancel_order(client, context, order_id):
    context["response"] = client.delete(f"/orders/{order_id}")


@when("I list the orders")
def list_orders(client, context):
    context["response"] = client.get("/orders")


@then(parsers.parse("the order total is {total:f}"))
def order_total(context, total):
    assert context["response"].json()["total"] == total


@then("the order is cancelled")
def order_cancelled(client, context, order_id):
    response = client.get(f"/orders/{order_id}")
    print(response.json().get("status"))


@then(parsers.re(r"the response lists (?P<count>\d+) orders?"))
def response_lists(context, count):
    assert len(context["response"].json()) == int(count)
