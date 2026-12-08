from selenium import webdriver

from pages.cart_page import CartPage
from pages.inventory_page import InventoryPage
from pages.login_page import LoginPage


def before_scenario(context, scenario):
    options = webdriver.ChromeOptions()
    options.add_argument("--headless=new")
    context.driver = webdriver.Chrome(options=options)
    context.login_page = LoginPage(context.driver)
    context.inventory_page = InventoryPage(context.driver)
    context.cart_page = CartPage(context.driver)


def after_scenario(context, scenario):
    context.driver.quit()
