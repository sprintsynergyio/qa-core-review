*** Settings ***
Library    SeleniumLibrary
Test Setup    Open Browser    https://www.saucedemo.com    chrome
Test Teardown    Close Browser

*** Test Cases ***
User can sign in
    Input Text    id=user-name    standard_user
    Input Text    id=password    secret_sauce
    Click Element    id=login-button
    Go To    https://www.saucedemo.com/inventory.html
