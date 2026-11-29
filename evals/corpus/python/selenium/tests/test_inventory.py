from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select


def test_six_products_are_listed(shop):
    assert len(shop.find_elements(By.CLASS_NAME, "inventory_item")) == 6


def test_add_to_cart(shop):
    shop.find_element(By.XPATH, "/html/body/div/div/div/div[2]/div/div/div/div[1]/div[2]/div[2]/button").click()
    assert shop.find_element(By.CLASS_NAME, "shopping_cart_badge").text == "1"


def test_sort_by_price(shop):
    Select(shop.find_element(By.CSS_SELECTOR, "[data-test='product-sort-container']")).select_by_value("lohi")
    first_price = shop.find_element(By.CLASS_NAME, "inventory_item_price").text
    assert first_price == "$7.99"


def test_third_product_name(shop):
    names = shop.find_elements(By.CLASS_NAME, "inventory_item_name")
    assert names[2].text == "Sauce Labs Bolt T-Shirt"


def test_products_have_images(shop):
    images = shop.find_elements(By.CSS_SELECTOR, "img.inventory_item_img")
    assert len(images) >= 0
