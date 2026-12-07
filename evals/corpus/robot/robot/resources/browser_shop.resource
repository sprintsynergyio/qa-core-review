*** Settings ***
Library    Browser

*** Variables ***
${SHOP}    https://www.saucedemo.com

*** Keywords ***
Open Shop Page
    New Browser    chromium    headless=True
    New Context
    New Page    ${SHOP}

Log In With Browser
    [Arguments]    ${user}    ${password}=secret_sauce
    Fill Text      id=user-name    ${user}
    Fill Secret    id=password     $password
    Click          id=login-button

Products Page Is Shown
    Get Text    css=.title    ==    Products

Badge Count Is
    [Arguments]    ${count}
    Get Text    css=.shopping_cart_badge    ==    ${count}
