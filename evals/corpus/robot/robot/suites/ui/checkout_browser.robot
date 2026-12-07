*** Settings ***
Library           Browser
Resource          ../../resources/browser_shop.resource
Test Setup        Run Keywords    Open Shop Page    AND    Log In With Browser    standard_user
Test Teardown     Close Context

*** Test Cases ***
Checkout Shows Thank You
    Click    id=add-to-cart-sauce-labs-backpack
    Click    css=.shopping_cart_link
    Click    id=checkout
    Fill Text    id=first-name    Ada
    Fill Text    id=last-name    Lovelace
    Fill Text    id=postal-code    10115
    Click    id=continue
    Click    id=finish
    Get Text    css=.complete-header    ==    Thank you for your order!

Checkout Needs A First Name
    Click    css=.shopping_cart_link
    Click    id=checkout
    Click    id=continue
    Get Text    css=[data-test="error"]    contains    First Name is required

Screenshot Of The Cart
    Click    css=.shopping_cart_link
    Take Screenshot

Title Is Checked Softly
    Click    css=.shopping_cart_link
    Click    id=checkout
    Run Keyword And Continue On Failure    Get Text    css=.title    ==    Checkout: Your Information

Error Is Hidden In Try
    Click    css=.shopping_cart_link
    Click    id=checkout
    Click    id=continue
    TRY
        Get Text    css=[data-test="error"]    ==    Error: First Name is required
    EXCEPT
        Log    no error shown
    FINALLY
        Take Screenshot
    END

Failure In Try Is Reported
    Click    css=.shopping_cart_link
    TRY
        Get Text    css=.title    ==    Your Cart
    EXCEPT    AS    ${error}
        Fail    The cart page did not open: ${error}
    END
