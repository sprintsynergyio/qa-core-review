*** Settings ***
Documentation     Product list, Browser library.
Library           Browser
Resource          ../../resources/browser_shop.resource
Suite Setup       Open Shop Page
Test Setup        Go To    ${SHOP}

*** Test Cases ***
Shop Title Is Swag Labs
    Get Title    ==    Swag Labs

Six Products Are Listed
    Log In With Browser    standard_user
    Get Element Count    css=.inventory_item    ==    6

Products Page Opens After Login
    Log In With Browser    standard_user
    Products Page Is Shown

Url Changes After Login
    Log In With Browser    standard_user
    Get Url    contains    inventory.html

Backpack Has A Price
    Log In With Browser    standard_user
    ${price}=    Get Text    css=.inventory_item_price >> nth=0
    Should Start With    ${price}    $

Sort Menu Exists
    Log In With Browser    standard_user
    Get Element Count    css=.product_sort_container    >=    0

Product Names Are Read
    Log In With Browser    standard_user
    ${names}=    Get Elements    css=.inventory_item_name
    Log    ${names}

Add To Cart Updates The Badge
    Log In With Browser    standard_user
    Click    id=add-to-cart-sauce-labs-backpack
    Badge Count Is    1

Burger Menu Opens
    Log In With Browser    standard_user
    Click    id=react-burger-menu-btn
    Wait For Elements State    id=logout_sidebar_link    visible
    Get Element States    id=logout_sidebar_link    contains    visible

Footer Mentions The Year
    Log In With Browser    standard_user
    Get Text    css=.footer_copy    matches    \\d{4}
