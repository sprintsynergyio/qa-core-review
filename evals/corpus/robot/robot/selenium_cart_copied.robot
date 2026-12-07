*** Settings ***
Library    SeleniumLibrary

*** Test Cases ***
Adds an apple from the inventory list
    Go To    https://www.saucedemo.com/inventory.html
    Click Element    id=add-to-cart-apple
    Should Be Equal    ${cart_count}    1
Adds a pear from the inventory list
    Go To    https://www.saucedemo.com/inventory.html
    Click Element    id=add-to-cart-apple
    Should Be Equal    ${cart_count}    1
