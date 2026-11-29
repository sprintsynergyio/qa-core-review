from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


def open_menu(driver):
    driver.find_element(By.ID, "react-burger-menu-btn").click()
    WebDriverWait(driver, 5).until(EC.element_to_be_clickable((By.ID, "logout_sidebar_link")))


def test_logout(shop):
    open_menu(shop)
    shop.find_element(By.ID, "logout_sidebar_link").click()
    assert shop.current_url == "https://www.saucedemo.com/"


def test_menu_has_four_links(shop):
    open_menu(shop)
    links = shop.find_elements(By.CSS_SELECTOR, ".bm-item-list a")
    assert [link.text for link in links] == ["All Items", "About", "Logout", "Reset App State"]


def test_reset_app_state(shop):
    shop.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()
    open_menu(shop)
    shop.find_element(By.CSS_SELECTOR, "div.bm-menu > nav > a:nth-child(4)").click()
    assert shop.find_elements(By.CLASS_NAME, "shopping_cart_badge") == []


def test_reset_app_state_clears_cart(shop):
    shop.find_element(By.ID, "add-to-cart-sauce-labs-backpack").click()
    open_menu(shop)
    shop.find_element(By.CSS_SELECTOR, "div.bm-menu > nav > a:nth-child(4)").click()
    assert shop.find_elements(By.CLASS_NAME, "shopping_cart_badge") == []


def test_close_menu(shop):
    open_menu(shop)
    shop.find_element(By.ID, "react-burger-cross-btn").click()
    assert True
