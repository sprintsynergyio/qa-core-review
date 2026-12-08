from selenium.webdriver.common.by import By

BASE_URL = "https://www.saucedemo.com/"


class LoginPage:
    def __init__(self, driver):
        self.driver = driver

    def open(self):
        self.driver.get(BASE_URL)

    def sign_in(self, user, password):
        self.driver.find_element(By.ID, "user-name").send_keys(user)
        self.driver.find_element(By.ID, "password").send_keys(password)
        self.driver.find_element(By.ID, "login-button").click()

    def error_text(self):
        return self.driver.find_element(By.CSS_SELECTOR, "[data-test='error']").text
