import re

from playwright.sync_api import Page, expect


def test_shows_six_products(logged_in: Page):
    expect(logged_in.locator(".inventory_item")).to_have_count(6)


def test_add_first_product(logged_in: Page):
    logged_in.locator("#inventory_container > div > div:nth-child(1) > div.inventory_item_description > div.pricebar > button").click()
    expect(logged_in.locator(".shopping_cart_badge")).to_have_text("1")


def test_open_product_details(logged_in: Page):
    logged_in.locator("xpath=//div[@class='inventory_list']/div[2]/div[2]/div[1]/a").click()
    title = logged_in.locator(".inventory_details_name").text_content()
    print(f"Product title: {title}")


def test_sort_by_price(logged_in: Page):
    logged_in.locator("[data-test='product-sort-container']").select_option("lohi")
    expect(logged_in.locator(".inventory_item_price").first).to_have_text("$7.99")


def test_prices_look_like_money(logged_in: Page):
    prices = logged_in.locator(".inventory_item_price").all_text_contents()
    assert len(prices) == 6
    for price in prices:
        assert re.fullmatch(r"\$\d+\.\d{2}", price)
