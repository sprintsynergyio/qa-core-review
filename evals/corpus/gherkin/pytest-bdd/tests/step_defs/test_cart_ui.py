from playwright.sync_api import Page, expect
from pytest_bdd import given, parsers, scenarios, then, when

scenarios("cart_ui.feature")


@given("I am signed in to the shop")
def signed_in(page: Page):
    page.goto("https://www.saucedemo.com/")
    page.get_by_placeholder("Username").fill("standard_user")
    page.get_by_placeholder("Password").fill("secret_sauce")
    page.get_by_role("button", name="Login").click()


@when(parsers.parse('I add "{product}" to the cart'))
def add_product(page: Page, product):
    page.locator(".inventory_item").filter(has_text=product).get_by_role("button", name="Add to cart").click()


@when("I open the cart")
def open_cart(page: Page):
    page.locator(".shopping_cart_link").click()


@then(parsers.parse("the badge shows {count:d}"))
def badge_shows(page: Page, count):
    expect(page.locator(".shopping_cart_badge")).to_have_text(str(count))


@then(parsers.parse('the cart lists "{product}"'))
def cart_lists(page: Page, product):
    expect(page.locator(".cart_item")).to_contain_text(product)


@then("the checkout button is there")
def checkout_button(page: Page):
    page.get_by_role("button", name="Checkout").is_visible()


@when("I remove the product")
def remove_product(page: Page):
    page.get_by_role("button", name="Remove").click()


@then("the cart has no items")
def cart_has_no_items(page: Page):
    expect(page.locator(".cart_item")).to_have_count(0)
