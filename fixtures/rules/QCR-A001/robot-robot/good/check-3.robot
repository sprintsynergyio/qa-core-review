*** Test Cases ***
User sees the badge 3
    Given the shop is open
    Then the cart badge shows "3"

*** Keywords ***
The shop is open
    Go To    https://www.saucedemo.com

The cart badge shows "${count}"
    Badge Text Is    ${count}

Badge Text Is
    [Arguments]    ${count}
    Element Text Should Be    css=.shopping_cart_badge    ${count}
