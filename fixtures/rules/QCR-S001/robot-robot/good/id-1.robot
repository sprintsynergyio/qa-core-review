*** Test Cases ***
Clicks a stable id 1
    Click Element    id=login-button-1
    Should Be Equal    ${total}    1
