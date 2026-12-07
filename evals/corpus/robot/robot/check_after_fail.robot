*** Settings ***
Library    SeleniumLibrary

*** Test Cases ***
The flow stops and still has a later check
    Go To    https://www.saucedemo.com/cart.html
    Fail    cart page did not load
    Page Should Contain    Your Cart
