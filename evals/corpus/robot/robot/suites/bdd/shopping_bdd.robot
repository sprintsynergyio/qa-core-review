*** Settings ***
Documentation     Shopping stories in Given/When/Then style.
Resource          ../../resources/common.resource
Test Teardown     Close Shop

*** Test Cases ***
Customer Adds A Backpack
    Given the shop is open
    When the customer adds "sauce-labs-backpack" to the cart
    Then the cart badge shows 1

Customer Removes The Backpack
    Given the shop is open
    And the customer adds "sauce-labs-backpack" to the cart
    When the customer removes "sauce-labs-backpack" from the cart
    Then the cart is empty

Customer Sees Products
    Given the shop is open
    Then login should succeed

Customer Opens The Cart
    Given the shop is open
    When the customer opens the cart
    Then the cart page is shown

Customer Cannot Check Out Without Name
    Given the shop is open
    And the customer adds "sauce-labs-backpack" to the cart
    When the customer checks out without a name
    Then the error says "Error: First Name is required"
    But the cart badge shows 1

Customer Logs Out
    Given the shop is open
    When the customer logs out
    Then the login page is shown

*** Keywords ***
The shop is open
    Open Shop
    Login As    standard_user

The customer adds "${item}" to the cart
    Add To Cart    ${item}

The customer removes "${item}" from the cart
    Remove From Cart    ${item}

The cart badge shows ${count}
    Cart Badge Should Show "${count}"

The cart is empty
    Page Should Not Contain Element    css=.shopping_cart_badge

The customer opens the cart
    Click Element    css=.shopping_cart_link

The cart page is shown
    Capture Page Screenshot

The customer checks out without a name
    Click Element    css=.shopping_cart_link
    Click Button    id=checkout
    Click Button    id=continue

The error says "${text}"
    Element Text Should Be    css=[data-test="error"]    ${text}

The customer logs out
    Click Button    id=react-burger-menu-btn
    Click Link    id=logout_sidebar_link

The login page is shown
    Wait Until Element Is Visible    id=login-button
    Location Should Be    https://www.saucedemo.com/
