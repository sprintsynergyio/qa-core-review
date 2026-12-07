*** Settings ***
Library    Browser

*** Test Cases ***
The postal code is what was typed
    New Page    https://www.saucedemo.com/checkout-step-one.html
    Fill Text    id=postal-code    94105
    ${code}=    Get Text    id=postal-code
    Should Be Equal    ${code}    94105
