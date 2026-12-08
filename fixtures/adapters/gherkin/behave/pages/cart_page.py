class CartPage:
    def __init__(self, driver):
        self.driver = driver

    def assert_count(self, count):
        badge = self.driver.find_element("css selector", ".shopping_cart_badge")
        assert badge.text == str(count)
