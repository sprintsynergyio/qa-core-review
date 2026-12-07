*** Settings ***
Library           SeleniumLibrary
Resource          ../../resources/common.resource
Suite Setup       Open Shop And Log In
Suite Teardown    Run Keywords    Capture Page Screenshot
...               AND    Close All Browsers

*** Test Case ***
Menu Lists Four Links
    Click Button    id=react-burger-menu-btn
    ${links}=    Get Element Count    css=.bm-item
    Should Be Equal As Integers    ${links}    4

About Link Points To The Project Site
    Click Button    id=react-burger-menu-btn
    ${href}=    Get Element Attribute    id=about_sidebar_link    href
    Should Contain    ${href}    https://

Reset Clears The Cart
    Add To Cart    sauce-labs-backpack
    Click Button    id=react-burger-menu-btn
    Click Link    id=reset_sidebar_link
    WHILE    ${{len($cart) > 0}}    limit=5
        Remove From Cart    sauce-labs-backpack
    END
    Page Should Not Contain Element    css=.shopping_cart_badge

Menu Closes Again
    Click Button    id=react-burger-menu-btn
    Click Button    id=react-burger-cross-btn
    Wait Until Element Is Not Visible    css=.bm-menu-wrap
    Element Should Not Be Visible    css=.bm-menu-wrap

All Items Link Works
    Click Button    id=react-burger-menu-btn
    Click Link    id=inventory_sidebar_link
    Inventory Page Should Be Open

Menu Has No Error Banner
    Click Button    id=react-burger-menu-btn
    GROUP    Look for errors
        ${errors}=    Get Element Count    css=[data-test="error"]
    END
    Should Be Equal As Integers    ${errors}    0

*** Keywords
Wait For The Menu
    Wait Until Element Is Visible    css=.bm-menu
