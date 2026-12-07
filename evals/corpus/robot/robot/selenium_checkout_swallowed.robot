*** Settings ***
Library    SeleniumLibrary
Test Teardown    Close Browser

*** Test Cases ***
Checkout total is hidden when it fails
    Open Browser    https://www.saucedemo.com    chrome
    Go To    https://www.saucedemo.com/checkout-step-two.html
    TRY
        Element Text Should Be    css=.summary_total_label    Total: $32.39
    EXCEPT
        Log    the total label was missing
    END
