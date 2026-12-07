*** Settings ***
Library    Browser

*** Test Cases ***
User opens checkout
    New Page    https://www.saucedemo.com/cart.html
    Click    id=checkout
    Fill Text    id=first-name    Ada
    Fill Text    id=last-name    Lovelace
    Fill Text    id=postal-code    10001
    Click    id=continue
