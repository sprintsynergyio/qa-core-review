*** Settings ***
Library    SeleniumLibrary

*** Test Cases ***
The backpack price is compared
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${backpack_price}
