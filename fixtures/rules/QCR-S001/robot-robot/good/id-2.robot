*** Test Cases ***
Clicks a stable id 2
    Click Element    id=login-button-2
    Should Be Equal    ${total}    2
