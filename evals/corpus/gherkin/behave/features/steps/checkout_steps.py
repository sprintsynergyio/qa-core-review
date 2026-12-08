from behave import then, when
from selenium.webdriver.common.by import By


@when('I check out as "{first}" "{last}" "{postal_code}"')
def step_check_out(context, first, last, postal_code):
    context.inventory_page.open_cart()
    context.cart_page.checkout()
    context.cart_page.fill_information(first, last, postal_code)


@when('I check out without a "{field}"')
def step_check_out_without(context, field):
    values = {"first name": "Grace", "last name": "Hopper", "postal code": "20500"}
    values[field] = ""
    context.inventory_page.open_cart()
    context.cart_page.checkout()
    context.cart_page.fill_information(values["first name"], values["last name"], values["postal code"])


@when("I finish the order")
def step_finish(context):
    context.driver.find_element(By.ID, "finish").click()


@then("the order is confirmed")
def step_order_confirmed(context):
    header = context.driver.find_element(By.CLASS_NAME, "complete-header").text
    assert header == "Thank you for your order!"


@then('checkout stops with "{message}"')
def step_checkout_error(context, message):
    context.cart_page.assert_error(message)


@then("the item total is shown")
def step_item_total(context):
    total = context.driver.find_element(By.CLASS_NAME, "summary_subtotal_label").text
    print(f"item total: {total}")


@then('the tax is "{tax}"')
def step_tax(context, tax):
    label = context.driver.find_element(By.CLASS_NAME, "summary_tax_label").text
    assert label == f"Tax: {tax}"
