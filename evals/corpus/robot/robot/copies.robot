*** Test Cases ***
Adds an apple
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${count}    1
Adds a pear
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${count}    1
