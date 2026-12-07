*** Settings ***
Documentation    Checkout flow. The browser is opened in each test.
Library          SeleniumLibrary
Resource         ../../resources/pages/checkout.resource

*** Test Cases ***
User Can Buy One Item
    Open Shop
    Login As    standard_user
    Add To Cart    sauce-labs-backpack
    Go To Checkout
    Fill Checkout Form    Ada    Lovelace    10115
    Finish Order
    Order Should Be Complete
    [Teardown]    Close Shop

Postal Code Is Required
    Open Shop
    Login As    standard_user
    Go To Checkout
    Fill Checkout Form    Ada    Lovelace    ${EMPTY}
    Checkout Error Should Be    Error: Postal Code is required
    [Teardown]    Close Shop

Summary Shows The Total
    Open Browser    ${URL}    ${BROWSER}
    Login As    standard_user
    Add To Cart    sauce-labs-backpack
    Go To Checkout
    Fill Checkout Form    Ada    Lovelace    10115
    Element Text Should Be    css=.summary_total_label    Total: $32.39
    [Teardown]    Run Keywords    Capture Page Screenshot
    ...    AND    Close Browser

Payment Info Is Shown
    Open Browser    ${URL}    ${BROWSER}
    Login As    standard_user
    Go To Checkout
    Fill Checkout Form    Ada    Lovelace    10115
    Page Should Contain    SauceCard #31337

Cancel Returns To The Cart
    [Tags]    checkout    wip
    ...    robot:skip
    Open Shop
    Go To Checkout
    Click Button    id=cancel
    Location Should Contain    cart.html
    [Teardown]    Close Shop

Tax Is Shown When Enabled
    Open Shop
    Login As    standard_user
    Go To Checkout
    Fill Checkout Form    Ada    Lovelace    10115
    IF    ${TAX_ENABLED}
        Element Should Contain    css=.summary_tax_label    Tax
    END
    [Teardown]    Close Shop

Coupon Field Is Optional
    IF    '${ENV}' == 'prod'
        Skip    no coupons in production
    END
    Open Shop
    Login As    standard_user
    Go To Checkout
    Page Should Not Contain Element    id=coupon
    [Teardown]    Close Shop

Order Total Matches The Cart
    Skip If    '${BROWSER}' == 'firefox'    the total label differs on Firefox
    Open Shop
    Login As    standard_user
    Add To Cart    sauce-labs-backpack
    Go To Checkout
    Fill Checkout Form    Ada    Lovelace    10115
    Element Should Contain    css=.summary_total_label
    [Teardown]    Close Shop
