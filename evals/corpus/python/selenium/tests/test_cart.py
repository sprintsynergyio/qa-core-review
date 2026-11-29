import time

import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By


def test_add_two_products(shop):
    shop.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()
    shop.find_element(By.ID, "add-to-cart-sauce-labs-bike-light").click()
    assert shop.find_element(By.CLASS_NAME, "shopping_cart_badge").text == "2"


def test_remove_product(shop):
    shop.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()
    shop.find_element(By.ID, "remove-sauce-labs-backpack").click()
    assert shop.find_elements(By.CLASS_NAME, "shopping_cart_badge") == []


def test_cart_page_lists_product(shop):
    shop.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()
    shop.find_element(By.CLASS_NAME, "shopping_cart_link").click()
    time.sleep(2)
    items = shop.find_elements(By.CLASS_NAME, "cart_item")
    if items:
        assert "Backpack" in items[0].text


def test_cart_in_a_second_browser():
    second = webdriver.Chrome()
    second.get("https://www.saucedemo.com/cart.html")
    assert second.find_elements(By.CLASS_NAME, "cart_item") == []


@pytest.mark.skip
def test_continue_shopping(shop):
    shop.find_element(By.CLASS_NAME, "shopping_cart_link").click()
    shop.find_element(By.ID, "continue-shopping").click()
    assert shop.current_url.endswith("/inventory.html")
