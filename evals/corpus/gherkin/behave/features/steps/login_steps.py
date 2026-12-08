import time

from behave import given, step, then, when
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys


@given("the login page is open")
def step_open_login_page(context):
    context.login_page.open()


@given("I am signed in as the standard user")
def step_signed_in(context):
    context.login_page.open()
    context.login_page.sign_in("standard_user", "secret_sauce")


@when('I sign in as "{user}" with "{password}"')
def step_sign_in(context, user, password):
    context.login_page.sign_in(user, password)


@then("the inventory page is shown")
def step_inventory_shown(context):
    context.inventory_page.assert_loaded()


@then('the error message contains "{text}"')
def step_error_contains(context, text):
    message = context.login_page.error_text()
    assert text in message, message


@step("I wait for the page to settle")
def step_wait_for_page(context):
    time.sleep(5)


@then("the password field is masked")
def step_password_masked(context):
    field = context.driver.find_element(By.ID, "password")
    field.get_attribute("type")


@when('I type "{user}" and "{password}" and press enter')
def step_type_and_enter(context, user, password):
    context.driver.find_element(By.ID, "user-name").send_keys(user)
    context.driver.find_element(By.ID, "password").send_keys(password, Keys.ENTER)


@when("I log out")
def step_log_out(context):
    context.driver.find_element(By.ID, "react-burger-menu-btn").click()
    context.driver.find_element(By.ID, "logout_sidebar_link").click()


@then("I am back on the login page")
def step_back_on_login(context):
    assert context.driver.current_url == "https://www.saucedemo.com/"
