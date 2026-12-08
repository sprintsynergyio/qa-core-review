from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


class InventoryPage:
    def __init__(self, driver):
        self.driver = driver

    def assert_loaded(self):
        WebDriverWait(self.driver, 10).until(EC.url_contains("inventory.html"))
        assert self.driver.find_element(By.CLASS_NAME, "title").text == "Products"

    def add_to_cart(self, name):
        item = self.driver.find_element(By.XPATH, f"//div[@class='inventory_item'][.//div[text()='{name}']]")
        item.find_element(By.TAG_NAME, "button").click()

    def badge_count(self):
        badges = self.driver.find_elements(By.CLASS_NAME, "shopping_cart_badge")
        return int(badges[0].text) if badges else 0

    def open_cart(self):
        self.driver.find_element(By.CLASS_NAME, "shopping_cart_link").click()
