*** Settings ***
Library    SeleniumLibrary

*** Test Cases ***
Coupon SAVE10 is applied
    [Tags]    robot:skip    checkout
    Open Browser    https://www.saucedemo.com    chrome
    Input Text    id=promo-code    SAVE10
    Click Element    id=apply-coupon
    Page Should Contain    Discount: $3.20
    Close Browser
