*** Test Cases ***
Adds an apple 3
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${count}    3
Adds a pear 3    # expect: QCR-D001
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${count}    3
