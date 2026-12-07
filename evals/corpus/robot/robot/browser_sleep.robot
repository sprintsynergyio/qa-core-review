*** Settings ***
Library    Browser

*** Test Cases ***
The inventory waits on a timer
    New Page    https://www.saucedemo.com/inventory.html
    Sleep    3s
    Get Text    css=.title
    Should Be Equal    ${title_text}    Products
