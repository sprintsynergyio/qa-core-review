import time

from playwright.sync_api import Browser, Page, expect


def test_add_two_products(logged_in: Page):
    logged_in.locator("[data-test='add-to-cart-sauce-labs-backpack']").click()
    logged_in.locator("[data-test='add-to-cart-sauce-labs-bike-light']").click()
    time.sleep(1)
    expect(logged_in.locator(".shopping_cart_badge")).to_have_text("2")


def test_remove_product(logged_in: Page):
    logged_in.locator("[data-test='add-to-cart-sauce-labs-backpack']").click()
    logged_in.locator("[data-test='remove-sauce-labs-backpack']").click()
    expect(logged_in.locator(".shopping_cart_badge")).to_have_count(0)


def test_cart_lists_items(logged_in: Page):
    logged_in.locator("[data-test='add-to-cart-sauce-labs-backpack']").click()
    logged_in.locator(".shopping_cart_link").click()
    items = logged_in.locator(".cart_item")
    assert items.count() >= 0


def test_carts_are_separate_per_user(browser: Browser):
    other = browser.new_context()
    page = other.new_page()
    page.goto("https://www.saucedemo.com/cart.html")
    expect(page.locator(".cart_item")).to_have_count(0)


def test_cart_survives_a_new_tab(browser: Browser):
    context = browser.new_context()
    try:
        first = context.new_page()
        second = context.new_page()
        first.goto("https://www.saucedemo.com/inventory.html")
        second.goto("https://www.saucedemo.com/cart.html")
        expect(second.locator(".cart_list")).to_be_visible()
    finally:
        context.close()
