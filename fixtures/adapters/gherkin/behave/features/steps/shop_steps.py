from behave import given, step, then, use_step_matcher, when


@given("I am on the shop")
def step_open(context):
    context.driver.get("https://www.saucedemo.com/")


@when('I add {count:d} items')
def step_add(context, count):
    for _ in range(count):
        context.driver.find_element("css selector", ".btn_inventory").click()


@then("the badge shows {count:d}")
def step_badge(context, count):
    context.cart.assert_count(count)


@then("the price is {price:f}")
def step_price(context, price):
    assert context.driver.find_element("css selector", ".inventory_item_price").text == f"${price}"


@then("the rate is {rate:F} or {other:e} or {any:g}")
def step_rates(context, rate, other, any):
    assert rate > 0


@when("I type {word:w} then {symbols:W} then {text:S} and {amount:n}")
def step_types(context, word, symbols, text, amount):
    context.typed = [word, symbols, text, amount]


@step("I wait")
def step_wait(context):
    pass


@then('the message "{text}" is shown')
def step_message(context, text):
    raise NotImplementedError(u'STEP: Then the message "{text}" is shown')


use_step_matcher("re")


@when(r"I sort by (?P<order>name|price)")
def step_sort(context, order):
    context.driver.find_element("css selector", ".product_sort_container").click()


use_step_matcher("cfparse")


@then("the list has {count:d} rows")
def step_rows(context, count):
    assert len(context.driver.find_elements("css selector", ".inventory_item")) == count
