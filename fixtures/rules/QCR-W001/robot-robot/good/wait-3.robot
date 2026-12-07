*** Test Cases ***
Waits for the page 3
    Wait Until Page Contains    Products 3
    Should Be Equal    ${total}    23
