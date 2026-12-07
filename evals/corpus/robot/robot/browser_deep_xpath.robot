*** Settings ***
Library    Browser

*** Test Cases ***
The first add button is clicked by its path
    New Page    https://www.saucedemo.com/inventory.html
    Click    xpath=/html/body/div/div/div/div[2]/div/div/div/div[1]/div[2]/div[2]/button
    ${badge}=    Get Text    css=.shopping_cart_badge
    Should Be Equal    ${badge}    1
