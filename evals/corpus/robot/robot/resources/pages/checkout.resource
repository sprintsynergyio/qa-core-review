*** Settings ***
Library     SeleniumLibrary
Resource    ../common.resource

*** Keywords ***
Go To Checkout
    Click Element    css=.shopping_cart_link
    Click Button     id=checkout

Fill Checkout Form
    [Arguments]    ${first}    ${last}    ${zip}
    Input Text    id=first-name     ${first}
    Input Text    id=last-name      ${last}
    Input Text    id=postal-code    ${zip}
    Click Button    id=continue

Finish Order
    Click Button    id=finish

Complete Header Is Shown
    Element Text Should Be    css=.complete-header    Thank you for your order!

Order Should Be Complete
    Complete Header Is Shown
    Location Should Contain    checkout-complete

Checkout Error Should Be
    [Arguments]    ${text}
    Element Text Should Be    css=[data-test="error"]    ${text}
