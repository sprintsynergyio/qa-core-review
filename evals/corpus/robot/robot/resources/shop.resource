*** Keywords ***
Open The Shop
    Go To    https://www.saucedemo.com
    Title Should Be    Swag Labs

Read The Cart Badge
    ${badge}=    Get Text    css=.shopping_cart_badge
    Should Be Equal    ${badge}    1
