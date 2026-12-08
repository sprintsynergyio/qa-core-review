from selenium import webdriver

from pages.cart_page import CartPage


def before_scenario(context, scenario):
    context.driver = webdriver.Chrome()
    context.cart = CartPage(context.driver)


def after_scenario(context, scenario):
    context.driver.quit()
