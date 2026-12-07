*** Settings ***
Library    SeleniumLibrary

*** Test Cases ***
Tax line is checked only sometimes
    Open Browser    https://www.saucedemo.com    chrome
    Go To    https://www.saucedemo.com/checkout-step-two.html
    IF    ${tax_visible}
        Element Text Should Be    css=.summary_tax_label    Tax: $2.40
    END
    Close Browser
