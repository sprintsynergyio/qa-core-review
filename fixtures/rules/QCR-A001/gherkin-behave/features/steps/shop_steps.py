from behave import given, then, when


@given("I am on the shop")
def step_open(context):
    context.driver.get("https://www.saucedemo.com/")


@when('I log in as "{user}"')
def step_log_in(context, user):
    context.driver.find_element("id", "user-name").send_keys(user)
    context.driver.find_element("id", "login-button").click()


@when('I add "{name}" to the cart')
def step_add(context, name):
    context.driver.find_element("id", f"add-to-cart-{name}").click()


@when("I open the cart")
def step_open_cart(context):
    context.driver.find_element("class name", "shopping_cart_link").click()


@then("the badge shows {count:d}")
def step_badge(context, count):
    assert context.driver.find_element("class name", "shopping_cart_badge").text == str(count)


@then('I see the error "{message}"')
def step_error(context, message):
    assert context.driver.find_element("css selector", "[data-test='error']").text == message


@then('the cart lists "{name}"')
def step_cart_lists(context, name):
    assert name in context.driver.find_element("class name", "cart_list").text


@then("the products are listed")
def step_products(context):
    print(len(context.driver.find_elements("class name", "inventory_item")))


@then("the order is confirmed")
def step_confirmed(context):
    raise NotImplementedError("STEP: Then the order is confirmed")
