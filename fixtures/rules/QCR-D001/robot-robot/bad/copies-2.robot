*** Test Cases ***
Adds an apple 2
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${count}    2
Adds a pear 2    # expect: QCR-D001
    Go To    https://www.saucedemo.com/inventory.html
    Should Be Equal    ${count}    2
