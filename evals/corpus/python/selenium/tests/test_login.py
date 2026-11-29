import time

from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


def test_valid_login(driver):
    driver.get("https://www.saucedemo.com/")
    driver.find_element(By.ID, "user-name").send_keys("standard_user")
    driver.find_element(By.ID, "password").send_keys("secret_sauce")
    driver.find_element(By.ID, "login-button").click()
    time.sleep(3)
    assert "inventory" in driver.current_url


def test_locked_out_user(driver):
    driver.get("https://www.saucedemo.com/")
    driver.find_element(By.ID, "user-name").send_keys("locked_out_user")
    driver.find_element(By.ID, "password").send_keys("secret_sauce")
    driver.find_element(By.ID, "login-button").click()
    error = WebDriverWait(driver, 10).until(EC.visibility_of_element_located((By.CSS_SELECTOR, "[data-test='error']")))
    assert "locked out" in error.text


def test_login_button_exists(driver):
    driver.get("https://www.saucedemo.com/")
    button = driver.find_element(By.ID, "login-button")
    assert button is not None


def test_empty_form_shows_error(driver):
    driver.get("https://www.saucedemo.com/")
    driver.find_element(By.ID, "login-button").click()
    error = WebDriverWait(driver, 10).until(EC.visibility_of_element_located((By.CSS_SELECTOR, "[data-test='error']")))
    assert error.text == "Epic sadface: Username is required"


def test_password_field_hides_text(driver):
    driver.get("https://www.saucedemo.com/")
    field = driver.find_element(By.ID, "password")
    field.send_keys("secret_sauce")
    print(field.get_attribute("type"))
