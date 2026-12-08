from behave import given, then, use_step_matcher, when


@given('I have added "{name}" to the cart')
@when('I add "{name}" to the cart')
def step_add_to_cart(context, name):
    context.inventory_page.add_to_cart(name)


@when("I add these products to the cart")
def step_add_products(context):
    for row in context.table:
        context.inventory_page.add_to_cart(row["product"])


@when("I open the cart")
def step_open_cart(context):
    context.inventory_page.open_cart()


@when('I remove "{name}" from the cart')
def step_remove(context, name):
    context.cart_page.remove(name)


@then("the cart lists these products")
def step_cart_lists(context):
    expected = [row["product"] for row in context.table]
    assert context.cart_page.item_names() == expected


@then("the cart is empty")
def step_cart_empty(context):
    assert context.cart_page.item_names() == []


@then('the cart total is "{total}"')
def step_cart_total(context, total):
    raise NotImplementedError('STEP: Then the cart total is "{total}"')


use_step_matcher("re")


@then(r"the cart badge (?:shows|displays) (?P<count>\d+)")
def step_badge_count(context, count):
    assert context.inventory_page.badge_count() == int(count)


@then(r"the cart badge is (?:gone|hidden)")
def step_badge_gone(context):
    context.inventory_page.badge_count()


use_step_matcher("parse")
