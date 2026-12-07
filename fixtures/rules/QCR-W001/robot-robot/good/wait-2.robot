*** Test Cases ***
Waits for the page 2
    Wait Until Page Contains    Products 2
    Should Be Equal    ${total}    22
