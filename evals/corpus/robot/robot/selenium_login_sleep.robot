*** Settings ***
Library    SeleniumLibrary
Test Teardown    Close Browser

*** Test Cases ***
User waits out the splash
    Open Browser    https://www.saucedemo.com    chrome
    Input Text    id=user-name    standard_user
    Input Text    id=password    secret_sauce
    Click Element    id=login-button
    Sleep    2s
    Title Should Be    Swag Labs
