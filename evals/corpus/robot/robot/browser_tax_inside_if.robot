*** Settings ***
Library    Browser

*** Test Cases ***
Tax is asserted only inside the branch
    New Page    https://www.saucedemo.com/checkout-step-two.html
    IF    ${show_tax}
        ${tax}=    Get Text    css=.summary_tax_label
        Should Be Equal    ${tax}    Tax: $2.40
    END
