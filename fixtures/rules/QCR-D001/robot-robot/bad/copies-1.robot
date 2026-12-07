*** Test Cases ***
Adds an apple 1
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${count}    1
Adds a pear 1    # expect: QCR-D001
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${count}    1
