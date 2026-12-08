from selenium.webdriver.common.by import By


class CartPage:
    def __init__(self, driver):
        self.driver = driver

    def item_names(self):
        return [element.text for element in self.driver.find_elements(By.CLASS_NAME, "inventory_item_name")]

    def remove(self, name):
        self.driver.find_element(By.ID, "remove-" + name.lower().replace(" ", "-")).click()

    def checkout(self):
        self.driver.find_element(By.ID, "checkout").click()

    def fill_information(self, first, last, postal_code):
        self.driver.find_element(By.ID, "first-name").send_keys(first)
        self.driver.find_element(By.ID, "last-name").send_keys(last)
        self.driver.find_element(By.ID, "postal-code").send_keys(postal_code)
        self.driver.find_element(By.ID, "continue").click()

    def assert_error(self, message):
        error = self.driver.find_element(By.CSS_SELECTOR, "[data-test='error']").text
        assert error == message, f"expected {message!r}, got {error!r}"
