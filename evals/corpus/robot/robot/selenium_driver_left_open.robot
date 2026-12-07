*** Settings ***
Library    SeleniumLibrary

*** Test Cases ***
The catalog title is shown
    Open Browser    https://www.saucedemo.com    chrome
    Go To    https://www.saucedemo.com/inventory.html
    Title Should Be    Swag Labs
