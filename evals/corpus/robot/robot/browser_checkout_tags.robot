*** Settings ***
Library    Browser
Test Teardown    Close Page

*** Test Cases ***
Checkout shows the item total
    [Tags]    smoke    checkout
    New Page    https://www.saucedemo.com/checkout-step-two.html
    ${total}=    Get Text    css=.summary_total_label
    Should Be Equal    ${total}    Total: $32.39
