*** Settings ***
Library    SeleniumLibrary
Test Teardown    Close Browser

*** Test Cases ***
Rejects a wrong password
    Open Browser    https://www.saucedemo.com    chrome
    Input Text    id=user-name    standard_user
    Input Text    id=password    wrong-password
    Click Element    id=login-button
    Element Should Be Visible    css=[data-test=error]
    Element Text Should Be    css=[data-test=error]    Username and password do not match
