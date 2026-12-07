*** Settings ***
Library    Browser
Suite Teardown    Close Browser

*** Test Cases ***
The cart badge shows one item
    New Page    https://www.saucedemo.com/inventory.html
    Click    id=add-to-cart-sauce-labs-backpack
    ${badge}=    Get Text    css=.shopping_cart_badge
    Should Be Equal    ${badge}    1
