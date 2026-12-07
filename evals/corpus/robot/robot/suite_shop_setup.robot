*** Settings ***
Library    SeleniumLibrary
Test Setup    Open The Shop
Test Teardown    Close Browser

*** Test Cases ***
The cart starts empty
    Page Should Contain    Your Cart
    Element Text Should Be    css=.shopping_cart_badge    0

*** Keywords ***
Open The Shop
    Open Browser    https://www.saucedemo.com    chrome
    Go To    https://www.saucedemo.com/cart.html
    Title Should Be    Swag Labs
