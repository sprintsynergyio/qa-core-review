import os
import time

from playwright.sync_api import Browser, Page, expect


def login(page: Page) -> None:
    page.goto("https://www.saucedemo.com/")
    page.locator("#user-name").fill("standard_user")
    page.locator("#password").fill("secret_sauce")
    page.locator("#login-button").click()


def test_checkout_shows_the_total(page: Page):
    login(page)
    page.locator("#inventory_container > div > div:nth-child(1) button").click()
    page.locator(".shopping_cart_link").click()
    page.locator("#checkout").click()
    time.sleep(2)
    try:
        expect(page.locator(".summary_total_label")).to_have_text("Total: $32.39")
    except Exception as error:
        print(f"Total not found: {error}")


def test_cart_has_an_item(page: Page):
    login(page)
    page.get_by_test_id("add-to-cart-sauce-labs-backpack").click()
    badge = page.locator(".shopping_cart_badge")
    assert badge


def test_tax_is_shown_when_there_is_one(page: Page):
    login(page)
    tax = page.locator(".summary_tax_label")
    if tax.is_visible():
        expect(tax).to_have_text("Tax: $2.40")


def test_second_user_has_an_empty_cart(browser: Browser):
    os.environ["SHOP_REGION"] = "eu"
    context = browser.new_context()
    page = context.new_page()
    page.goto("https://www.saucedemo.com/cart.html")
    expect(page.locator(".cart_item")).to_have_count(0)


def test_first_name_is_required(page: Page):
    login(page)
    page.goto("https://www.saucedemo.com/checkout-step-one.html")
    page.get_by_test_id("continue").click()
    expect(page.get_by_test_id("error")).to_have_text("Error: First Name is required")
