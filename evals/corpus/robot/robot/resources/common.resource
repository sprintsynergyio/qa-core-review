*** Settings ***
Documentation    Shared setup for the SauceDemo UI suites.
Library          SeleniumLibrary
Resource         pages/inventory.resource

*** Variables ***
${URL}         https://www.saucedemo.com
${BROWSER}     headlesschrome
${PASSWORD}    secret_sauce

*** Keywords ***
Open Shop
    Open Browser    ${URL}    ${BROWSER}
    Set Selenium Timeout    10s

Close Shop
    Capture Page Screenshot
    Close All Browsers

Login As
    [Arguments]    ${user}    ${password}=${PASSWORD}
    Input Text        id=user-name    ${user}
    Input Password    id=password     ${password}
    Click Button      id=login-button

Login Should Succeed
    Inventory Page Should Be Open

Login Should Fail With "${message}"
    Element Should Contain    css=[data-test="error"]    ${message}

Open Shop And Log In
    Open Shop
    Login As    standard_user
