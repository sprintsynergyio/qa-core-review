*** Settings ***
Library    SeleniumLibrary
Suite Setup    Open Browser    https://www.saucedemo.com    chrome
Suite Teardown    Close Browser

*** Test Cases ***
User adds the first product
    Go To    https://www.saucedemo.com/inventory.html
    Click Element    xpath=/html/body/div/div/div/div[2]/div/div/div/div[1]/div[2]/div[2]/button
    Page Should Contain Element    css=.shopping_cart_badge
