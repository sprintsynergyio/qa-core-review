*** Test Cases ***
Waits for the page 1
    Wait Until Page Contains    Products 1
    Should Be Equal    ${total}    21
