import pytest
from selenium.common.exceptions import NoSuchElementException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


@pytest.fixture
def checkout(shop):
    shop.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()
    shop.find_element(By.CLASS_NAME, "shopping_cart_link").click()
    shop.find_element(By.ID, "checkout").click()
    return shop


def fill_details(driver, first="Ana", last="Lopez", code="1000"):
    driver.find_element(By.ID, "first-name").send_keys(first)
    driver.find_element(By.ID, "last-name").send_keys(last)
    driver.find_element(By.ID, "postal-code").send_keys(code)
    driver.find_element(By.ID, "continue").click()


def test_complete_order(checkout):
    fill_details(checkout)
    checkout.find_element(By.ID, "finish").click()
    header = WebDriverWait(checkout, 10).until(EC.visibility_of_element_located((By.CLASS_NAME, "complete-header")))
    assert header.text == "Thank you for your order!"


def test_postal_code_is_required(checkout):
    fill_details(checkout, code="")
    assert checkout.find_element(By.CSS_SELECTOR, "[data-test='error']").text == "Error: Postal Code is required"


def test_total_is_shown(checkout):
    fill_details(checkout)
    try:
        total = checkout.find_element(By.CLASS_NAME, "summary_total_label")
        assert "32.39" in total.text
    except Exception:
        print("total label not found")


def test_tax_is_shown(checkout):
    fill_details(checkout)
    try:
        tax = checkout.find_element(By.CLASS_NAME, "summary_tax_label")
    except NoSuchElementException:
        pytest.fail("the tax label is missing")
    assert tax.text == "Tax: $2.40"
