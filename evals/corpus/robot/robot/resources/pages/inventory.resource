*** Settings ***
Library    SeleniumLibrary

*** Keywords ***
Inventory Page Should Be Open
    Wait Until Element Is Visible    css=.inventory_list
    Element Text Should Be    css=.title    Products

Cart Badge Should Show "${count}"
    Element Text Should Be    css=.shopping_cart_badge    ${count}

Add To Cart
    [Arguments]    ${item}
    Click Button    id=add-to-cart-${item}

Remove From Cart
    [Arguments]    ${item}
    Click Button    id=remove-${item}

Sort Products By
    [Arguments]    ${value}
    Select From List By Value    css=[data-test="product-sort-container"]    ${value}

First Price Should Be
    [Arguments]    ${price}
    ${first}=    Get Text    css=.inventory_item_price
    Should Be Equal    ${first}    ${price}
