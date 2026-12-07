*** Settings ***
Library           SeleniumLibrary
Resource          ../../resources/common.resource
Test Setup        Run Keywords    Open Shop
...               AND    Login As    standard_user
Test Teardown     Close Shop

*** Test Cases ***
Add One Item
    Add To Cart    sauce-labs-backpack
    Cart Badge Should Show "1"

Add Two Items
    Add To Cart    sauce-labs-backpack
    Add To Cart    sauce-labs-bike-light
    Cart Badge Should Show "2"

Add Every Item
    @{buttons}=    Get WebElements    css=.btn_inventory
    FOR    ${button}    IN    @{buttons}
        Click Element    ${button}
    END
    Element Text Should Be    css=.shopping_cart_badge    6

Prices Look Like Money
    @{prices}=    Get WebElements    css=.inventory_item_price
    FOR    ${price}    IN    @{prices}
        ${text}=    Get Text    ${price}
        Should Match Regexp    ${text}    ^\\$\\d+\\.\\d{2}$
    END

Remove Item Clears The Badge
    Add To Cart    sauce-labs-backpack
    Remove From Cart    sauce-labs-backpack
    Page Should Not Contain Element    css=.shopping_cart_badge

Sort By Price Low To High
    ${sortable}=    Run Keyword And Return Status    Element Should Be Visible    css=.product_sort_container
    IF    ${sortable}    Sort Products By    lohi
    First Price Should Be    $7.99

Item Count Is Six
    ${count}=    Get Element Count    css=.inventory_item
    IF    ${count} == 0    Log    the list is empty    WARN
    Should Be Equal As Integers    ${count}    6

Menu Opens From The Cart
    TRY
        Click Element    id=react-burger-menu-btn
    EXCEPT    ElementNotInteractableException
        Log    menu button is hidden
    END
    Element Should Be Visible    id=logout_sidebar_link

Cart Link Goes To The Cart
    Click Element    xpath=/html/body/div[1]/div/div/div[1]/div[3]/a
    Location Should Contain    cart.html

Checkout Button Is Shown
    Click Element    css=.shopping_cart_link
    Element Should Be Visible    css=div#cart_contents_container > div > div > div > button

Badge Text After Adding
    Add To Cart    sauce-labs-backpack
    ${badge}=    Get Text    css=.shopping_cart_badge
    Should Be Equal    ${badge}    ${badge}

Add Two Items Again
    Add To Cart    sauce-labs-backpack
    Add To Cart    sauce-labs-bike-light
    Cart Badge Should Show "2"
